import { AnimationMixer, Box3, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, test } from 'vitest';
import { keepClipParts, migrateMeshAsset, MESH_ASSET_VERSION, newMeshAsset, type AssetClip, type MeshAsset } from '../src/content/mesh-asset';
import { addMeshNode, removeNodes, setPivot } from '../src/content/mesh-asset-edit';
import { CLIP_SMOOTH_PIECES, clipDuration, clipPoints, clipShares, pivotPoint, posedMatrices } from '../src/content/mesh-asset-parts';
import { clipTarget } from '../src/content/model-manifest';
import { transformPoint } from '../src/geometry/matrix';
import { buildPrimitive } from '../src/geometry/primitives';
import { analyseModel, ModelRig } from '../src/rendering/imported-model';
import { blenderAssetGlb, compileAssetGlb, editableFromGlb } from '../src/rendering/mesh-asset/glb';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';

/** Animation clips of an asset (document v5, docs/49 § 7.6 bis): schema, compilation, parity with the rooms' rig. */
beforeAll(() => {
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
});

const NOW = '2026-12-06T00:00:00.000Z';
const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
const withConfig = (asset: MeshAsset, parts: MeshAsset['config']['parts'], clips: unknown[]): MeshAsset =>
  migrateMeshAsset({ ...asset, config: { ...asset.config, role: 'articulated', parts, clips } });

/** A cabinet: a door hinged on its left edge (turns by 270°, to test long turns) and a drawer sliding out. */
function cabinet() {
  let asset = newMeshAsset('ast-00000000000000c1', 'Armoire', NOW);
  const body = addMeshNode(asset, buildPrimitive('box', { w: 0.6, h: 1, d: 0.4 }, { color: 0x6c7a83 }), 'Corps', { position: [0, 0.5, 0] });
  asset = body.asset;
  const door = addMeshNode(asset, buildPrimitive('box', { w: 0.6, h: 0.6, d: 0.04 }, { color: 0x4f7d5c }), 'Porte', { position: [0, 0.7, 0.22] });
  asset = setPivot(door.asset, door.id, pivotPoint(door.asset, door.id, 'left')!);
  const drawer = addMeshNode(asset, buildPrimitive('box', { w: 0.5, h: 0.2, d: 0.35 }, { color: 0xe2b13c }), 'Tiroir', { position: [0, 0.2, 0.05] });
  asset = drawer.asset;
  const parts: MeshAsset['config']['parts'] = [
    { id: 'porte', node: door.id, kind: 'turn', axis: 'y', travel: 270, input: 'in', seconds: 0.4 },
    { id: 'tiroir', node: drawer.id, kind: 'slide', axis: 'z', travel: 0.3, input: 'in', seconds: 0.4 },
  ];
  const clip: AssetClip = { id: 'ouvrir', input: 'value', parts: ['porte', 'tiroir'], keys: [{ at: 0, shares: [0, 0] }, { at: 1, shares: [1, 0.5] }, { at: 2.5, shares: [0.2, 1] }] };
  return { asset: withConfig(asset, parts, [clip]), clip, door: door.id, drawer: drawer.id };
}

describe('clips d’un asset (document v5)', () => {
  test('migration : un document v4 se lit, sans clip', () => {
    const { asset } = cabinet();
    const old = JSON.parse(JSON.stringify({ ...asset, version: 4, config: { ...asset.config, clips: undefined } }));
    const migrated = migrateMeshAsset(old);
    expect(MESH_ASSET_VERSION).toBe(6);
    expect(migrated.version).toBe(6);
    expect(migrated.config.clips).toEqual([]);
    expect(migrated.config.parts).toHaveLength(2);
  });

  test('migration : un document v5 garde ses clés régulières, à l’identique', () => {
    const { asset } = cabinet();
    const v5 = JSON.parse(JSON.stringify({ ...asset, version: 5 }));
    const migrated = migrateMeshAsset(v5);
    expect(migrated.version).toBe(6);
    expect(migrated.config.clips).toEqual(asset.config.clips);
    expect(migrated.config.clips.flatMap(clip => clip.keys).every(key => key.ease === undefined)).toBe(true);
  });

  test('règles : pièces existantes, une pièce par clip, clés en ordre depuis 0, une part par pièce, noms distincts', () => {
    const { asset, clip } = cabinet();
    const parts = asset.config.parts;
    const refused = (clips: unknown[]) => expect(() => withConfig(asset, parts, clips));
    refused([{ ...clip, parts: ['porte', 'absente'] , keys: clip.keys }]).toThrow(/pièce absente/);
    refused([clip, { ...clip, id: 'autre' }]).toThrow(/deux clips/);
    refused([{ ...clip, parts: ['porte', 'porte'] }]).toThrow(/deux clips \(ou deux fois\)/);
    refused([{ ...clip, keys: [{ at: 0.5, shares: [0, 0] }, { at: 1, shares: [1, 1] }] }]).toThrow(/clé à 0 s/);
    refused([{ ...clip, keys: [{ at: 0, shares: [0, 0] }, { at: 1, shares: [1, 1] }, { at: 1, shares: [0, 0] }] }]).toThrow(/se suivent/);
    refused([{ ...clip, keys: [{ at: 0, shares: [0] }, { at: 1, shares: [1, 1] }] }]).toThrow(/une part par pièce/);
    refused([{ ...clip, id: 'porte' }]).toThrow(/nom d’une pièce/);
    refused([{ ...clip, keys: [{ at: 0, shares: [0, 0] }] }]).toThrow();
    refused([{ ...clip, keys: [{ at: 0, shares: [0, 0] }, { at: 31, shares: [1, 1] }] }]).toThrow();
    refused([{ ...clip, keys: [{ at: 0, shares: [0, 0] }, { at: 1, shares: [1.5, 1] }] }]).toThrow();
    expect(withConfig(asset, parts, [clip]).config.clips[0]).toEqual(clip);
  });

  test('parts dans le temps : linéaires entre les clés, tenues avant et après', () => {
    const { clip } = cabinet();
    expect(clipDuration(clip)).toBe(2.5);
    expect([...clipShares(clip, -1)]).toEqual([['porte', 0], ['tiroir', 0]]);
    expect(clipShares(clip, 0.5).get('porte')).toBeCloseTo(0.5, 12);
    expect(clipShares(clip, 1.75).get('porte')).toBeCloseTo(0.6, 12);
    expect(clipShares(clip, 1.75).get('tiroir')).toBeCloseTo(0.75, 12);
    expect([...clipShares(clip, 9)]).toEqual([['porte', 0.2], ['tiroir', 1]]);
  });

  test('arrivées (v6) : douce par 8 morceaux de smoothstep, sèche tenue jusqu’à 10 ms avant la clé, régulière droite', () => {
    const base = { id: 'c', input: 'in' as const, parts: ['porte'] };
    const smooth: AssetClip = { ...base, keys: [{ at: 0, shares: [0] }, { at: 2, shares: [1], ease: 'smooth' }] };
    expect(clipPoints(smooth)).toHaveLength(CLIP_SMOOTH_PIECES + 1);
    expect(clipShares(smooth, 1).get('porte')).toBeCloseTo(0.5, 12);
    // At a piece's end: the smoothstep itself; between: straight.
    expect(clipShares(smooth, 0.5).get('porte')).toBeCloseTo(0.25 * 0.25 * (3 - 0.5), 12);
    const a = 0.125 * 0.125 * (3 - 0.25);
    expect(clipShares(smooth, 0.125).get('porte')).toBeCloseTo(a / 2, 12);
    // Slow start and end, fast middle.
    expect(clipShares(smooth, 0.2).get('porte')!).toBeLessThan(0.1);
    expect(clipShares(smooth, 1.8).get('porte')!).toBeGreaterThan(0.9);
    const snap: AssetClip = { ...base, keys: [{ at: 0, shares: [0.2] }, { at: 1, shares: [0.8], ease: 'snap' }, { at: 1.005, shares: [0], ease: 'snap' }] };
    expect(clipShares(snap, 0.99).get('porte')).toBeCloseTo(0.2, 12);
    expect(clipShares(snap, 0.995).get('porte')).toBeCloseTo(0.5, 12);
    expect(clipShares(snap, 1).get('porte')).toBeCloseTo(0.8, 12);
    // Two keys 5 ms apart: held half the gap.
    expect(clipShares(snap, 1.0025).get('porte')).toBeCloseTo(0.8, 12);
    expect(clipShares(snap, 1.005).get('porte')).toBeCloseTo(0, 12);
    const linear: AssetClip = { ...base, keys: [{ at: 0, shares: [0] }, { at: 2, shares: [1], ease: 'linear' }] };
    expect(clipPoints(linear)).toHaveLength(2);
    expect(clipShares(linear, 0.5).get('porte')).toBeCloseTo(0.25, 12);
  });

  test('une pièce retirée quitte ses clips ; un clip sans pièce disparaît', () => {
    const { asset, clip, door, drawer } = cabinet();
    const noDoor = removeNodes(asset, [door]);
    expect(noDoor.config.clips).toEqual([{ ...clip, parts: ['tiroir'], keys: clip.keys.map(key => ({ ...key, shares: [key.shares[1]] })) }]);
    expect(removeNodes(noDoor, [drawer]).config.clips).toEqual([]);
    expect(keepClipParts(asset.config.clips, asset.config.parts)).toBe(asset.config.clips);
  });

  test('publication : une animation GLB par clip, le clip au manifeste, ses pièces hors des pièces', async () => {
    const { asset } = cabinet();
    const compiled = await compileAssetGlb(asset);
    expect(compiled.manifest.role).toBe('articulated');
    expect(compiled.manifest.clips).toEqual([{ id: 'ouvrir', name: 'ouvrir', input: 'value' }]);
    expect(compiled.manifest.parts).toEqual([]);
    // Notches of a clip moved by a number are published too.
    const notched = withConfig(asset, asset.config.parts, [{ ...asset.config.clips[0]!, positions: { table: [0, 40, 100] } }]);
    const { manifest } = await compileAssetGlb(notched);
    expect([1, 2, 3].map(n => clipTarget(manifest.clips[0]!, undefined, n))).toEqual([0, 0.4, 1]);
    const analysed = await analyseModel(buffer(compiled.bytes), 'armoire.glb', compiled.manifest);
    try {
      expect(analysed.report.errors).toEqual([]);
      expect(analysed.match.brokenClips).toEqual([]);
      expect(analysed.animations.map(clip => [clip.name, clip.duration])).toEqual([['ouvrir', 2.5]]);
    } finally {
      analysed.dispose();
    }
  });

  test('parité : le clip publié, joué par le rig des salles, pose les pièces comme l’atelier', async () => {
    const { asset, clip, door, drawer } = cabinet();
    const compiled = await compileAssetGlb(asset);
    const analysed = await analyseModel(buffer(compiled.bytes), 'armoire.glb', compiled.manifest);
    try {
      const rig = new ModelRig(analysed.scene, compiled.manifest, analysed.animations);
      const body = () => new Box3().setFromObject(analysed.scene.getObjectByName('mesh')!);
      const bodyExpected = new Box3(new Vector3(-0.3, 0, -0.2), new Vector3(0.3, 1, 0.2));
      const expectedBox = (matrix: number[], node: string) => {
        const mesh = asset.nodes.find(item => item.id === node)!.mesh!;
        const box = new Box3();
        for (let v = 0; v < mesh.positions.length / 3; v++) box.expandByPoint(new Vector3(...transformPoint(matrix, [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!])));
        return box;
      };
      // 0.4 s: the door at 108°; 0.75 s: at 202.5° (a quaternion step would take the short way).
      for (const time of [0, 0.4, 0.75, 1, 1.3, 1.75, 2.5]) {
        rig.pose('ouvrir', time / clipDuration(clip));
        analysed.scene.updateMatrixWorld(true);
        const offset = body().min.clone().sub(bodyExpected.min);
        const posed = posedMatrices(asset, clipShares(clip, time));
        for (const [name, node] of [['PIVOT_porte', door], ['PIVOT_tiroir', drawer]] as const) {
          const drawn = new Box3().setFromObject(analysed.scene.getObjectByName(name)!);
          const expected = expectedBox(posed.get(node)!, node);
          expect(drawn.min.clone().sub(offset).distanceTo(expected.min), `${name} à ${time} s`).toBeLessThan(1e-4);
          expect(drawn.max.clone().sub(offset).distanceTo(expected.max), `${name} à ${time} s`).toBeLessThan(1e-4);
        }
      }
    } finally {
      analysed.dispose();
    }
  });
});

describe('export pour Blender', () => {
  test('les clips deviennent des animations sur les nœuds des pièces, aux poses de l’atelier ; le fichier revient à l’identique', async () => {
    const { asset, clip, door, drawer } = cabinet();
    // Two nodes with the same label: the tracks must still find the right one.
    const same = { ...asset, nodes: asset.nodes.map(node => (node.id === drawer ? { ...node, label: 'Porte' } : node)) } as MeshAsset;
    const bytes = await blenderAssetGlb(same);
    const gltf = await new GLTFLoader().parseAsync(buffer(bytes), '');
    expect(gltf.animations.map(item => item.name)).toEqual(['ouvrir']);
    expect(gltf.animations[0]!.duration).toBeCloseTo(2.5, 5);
    const byNode = new Map<string, Object3D>();
    gltf.scene.traverse(object => { if (typeof object.userData.agirNode === 'string') byNode.set(object.userData.agirNode, object); });
    const mixer = new AnimationMixer(gltf.scene);
    const action = mixer.clipAction(gltf.animations[0]!);
    action.play();
    for (const time of [0, 0.4, 0.75, 1.3, 2.5]) {
      action.time = time;
      mixer.update(0);
      gltf.scene.updateMatrixWorld(true);
      const posed = posedMatrices(same, clipShares(clip, time));
      for (const node of [door, drawer]) {
        const object = byNode.get(node)!;
        for (const corner of [[0.3, 0.3, 0.02], [-0.25, -0.1, 0.17]] as const) {
          const drawn = object.localToWorld(new Vector3(...corner));
          const expected = new Vector3(...transformPoint(posed.get(node)!, [...corner]));
          expect(drawn.distanceTo(expected), `${node} à ${time} s`).toBeLessThan(1e-4);
        }
      }
    }
    mixer.stopAllAction();
    const back = await editableFromGlb(buffer(bytes), 'armoire', 'ast-00000000000000c9', NOW);
    expect(back.exact).toBe(true);
    expect(back.asset).toEqual(same);
  });
});

describe('parité tirée au hasard', () => {
  test('25 clips au hasard (tours longs, axes, pièces tournées, arrivées douces, régulières, sèches) : le rig des salles pose comme l’atelier', { timeout: 30_000 }, async () => {
    let seed = 12345;
    const next = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pick = <T,>(items: readonly T[]) => items[Math.floor(next() * items.length)]!;
    const base = cabinet();
    for (let round = 0; round < 25; round++) {
      // The pieces turned at random: the rest rotation enters every pose.
      const nodes = base.asset.nodes.map(node => (node.id === base.door || node.id === base.drawer ? { ...node, rotation: [next() * 360 - 180, next() * 360 - 180, next() * 360 - 180] as [number, number, number] } : node));
      const parts: MeshAsset['config']['parts'] = [
        { id: 'porte', node: base.door, kind: 'turn', axis: pick(['x', 'y', 'z'] as const), travel: Math.round(next() * 2000 - 1000), input: 'in', seconds: 0.4 },
        { id: 'tiroir', node: base.drawer, kind: pick(['turn', 'slide'] as const), axis: pick(['x', 'y', 'z'] as const), travel: Math.round(next() * 600 - 300) / 100, input: 'in', seconds: 0.4 },
      ];
      const count = 2 + Math.floor(next() * 5);
      let at = 0;
      const keys = Array.from({ length: count }, (_, k) => {
        if (k) at = Math.round((at + 0.1 + next() * 3) * 100) / 100;
        const ease = k ? pick([undefined, 'smooth', 'linear', 'snap'] as const) : undefined;
        return { at, shares: [Math.round(next() * 100) / 100, Math.round(next() * 100) / 100], ...(ease ? { ease } : {}) };
      });
      const clip: AssetClip = { id: 'jeu', input: 'value', parts: ['porte', 'tiroir'], keys };
      const asset = withConfig({ ...base.asset, nodes }, parts, [clip]);
      const compiled = await compileAssetGlb(asset);
      const analysed = await analyseModel(buffer(compiled.bytes), 'hasard.glb', compiled.manifest);
      try {
        const rig = new ModelRig(analysed.scene, compiled.manifest, analysed.animations);
        // World positions of the pivots' corners, relative to the fixed body's first corner.
        const corners = [[0.3, 0.3, 0.02], [-0.3, -0.3, -0.02], [0.25, -0.1, 0.17]] as const;
        // Random instants, and around each sharp arrival: held 6 ms before, arrived at the key.
        const snaps = keys.filter(key => key.ease === 'snap').flatMap(key => [key.at - 0.006, key.at]);
        const times = [0, clipDuration(clip), ...snaps, ...Array.from({ length: 6 }, () => next() * clipDuration(clip))];
        for (const time of times) {
          rig.pose('jeu', time / clipDuration(clip));
          analysed.scene.updateMatrixWorld(true);
          const posed = posedMatrices(asset, clipShares(clip, time));
          const body = analysed.scene.getObjectByName('mesh')!;
          // The importer may re-centre the model: the fixed body is drawn in the asset's space,
          // so its origin is the asset's.
          const drawnOrigin = body.localToWorld(new Vector3(0, 0, 0));
          for (const [name, node] of [['PIVOT_porte', base.door], ['PIVOT_tiroir', base.drawer]] as const) {
            const pivot = analysed.scene.getObjectByName(name)!;
            for (const corner of corners) {
              const drawn = pivot.localToWorld(new Vector3(...corner)).sub(drawnOrigin);
              const expected = new Vector3(...transformPoint(posed.get(node)!, [...corner]));
              expect(drawn.distanceTo(expected), `tour ${round}, ${name} à ${time.toFixed(3)} s`).toBeLessThan(1e-3);
            }
          }
        }
      } finally {
        analysed.dispose();
      }
    }
  });
});

describe('clips dans l’atelier', () => {
  function editor() {
    let n = 0;
    let clock = 0;
    const model = new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => NOW, clock: () => (clock += 100) });
    model.addPrimitive('box');
    model.addPart();
    model.addPrimitive('cylinder');
    model.addPart();
    return model;
  }

  test('créer, régler, clés, pièces, essayer, retirer : chaque étape s’annule, le document reste valide', () => {
    const model = editor();
    const [a, b] = model.asset.config.parts.map(part => part.id) as [string, string];
    expect(model.addClip()).toBe(true);
    const clip = () => model.asset.config.clips[0]!;
    // Arrival smooth, as R-01's gestures.
    expect(clip()).toEqual({ id: 'clip', input: 'in', parts: [a, b], keys: [{ at: 0, shares: [0, 0] }, { at: 1, shares: [1, 1], ease: 'smooth' }] });
    // No free part left: a second clip is refused.
    expect(model.addClip()).toBe(false);
    expect(model.message).toMatch(/déjà dans un clip/);
    // A key in the middle holds the pose shown there, and arrives as the stretch it cuts.
    expect(model.addClipKey('clip', 0.5)).toBe(true);
    expect(clip().keys[1]).toEqual({ at: 0.5, shares: [0.5, 0.5], ease: 'smooth' });
    expect(model.addClipKey('clip', 0.5)).toBe(false);
    // One slider gesture is one step of history.
    for (const value of [0.6, 0.7, 0.8]) model.setClipKey('clip', 1, { shares: { [a]: value } }, 'glisse');
    model.seal();
    expect(clip().keys[1]!.shares).toEqual([0.8, 0.5]);
    model.undo();
    expect(clip().keys[1]!.shares).toEqual([0.5, 0.5]);
    model.redo();
    expect(clip().keys[1]!.shares).toEqual([0.8, 0.5]);
    // Arrival: sharp, steady (written as nothing, as version 5), kept when the key is moved; none
    // on the first key.
    model.setClipKey('clip', 1, { ease: 'snap' });
    expect(clip().keys[1]!.ease).toBe('snap');
    model.setClipKey('clip', 1, { shares: { [b]: 0.4 } });
    expect(clip().keys[1]!.ease).toBe('snap');
    model.setClipKey('clip', 1, { ease: 'linear' });
    expect('ease' in clip().keys[1]!).toBe(false);
    model.undo();
    expect(clip().keys[1]!.ease).toBe('snap');
    model.setClipKey('clip', 0, { ease: 'snap' });
    expect('ease' in clip().keys[0]!).toBe(false);
    model.undo();
    model.undo();
    expect(clip().keys[1]).toEqual({ at: 0.5, shares: [0.8, 0.5], ease: 'smooth' });
    // A key's time stays between its neighbours; the first stays at 0 s.
    model.setClipKey('clip', 1, { at: 5 });
    expect(clip().keys[1]!.at).toBe(0.99);
    model.setClipKey('clip', 0, { at: 2 });
    expect(clip().keys[0]!.at).toBe(0);
    // The last key moves freely up to 30 s.
    model.setClipKey('clip', 2, { at: 40 });
    expect(clip().keys[2]!.at).toBe(30);
    // Preview: the parts at the clip's pose, never in the history.
    const before = model.asset;
    model.previewClip('clip', 0.99);
    expect(model.preview.get(a)).toBeCloseTo(0.8, 6);
    expect(model.asset).toBe(before);
    // Parts: the last cannot leave; a part out of the clip can join another one.
    expect(model.setClipPart('clip', b, false)).toBe(true);
    expect(clip().parts).toEqual([a]);
    expect(clip().keys.map(key => key.shares)).toEqual([[0], [0.8], [1]]);
    expect(model.setClipPart('clip', a, false)).toBe(false);
    expect(model.addClip()).toBe(true);
    expect(model.asset.config.clips[1]!.parts).toEqual([b]);
    expect(model.setClipPart('clip', b, true)).toBe(false);
    expect(model.message).toMatch(/autre clip/);
    // Keys: the first stays, two at least.
    expect(model.removeClipKey('clip', 0)).toBe(false);
    expect(model.removeClipKey('clip', 1)).toBe(true);
    expect(model.removeClipKey('clip', 1)).toBe(false);
    expect(model.updateClip('clip', { input: 'value', positions: { table: [0, 50, 100] } })).toBe(true);
    expect(clip().positions).toEqual({ table: [0, 50, 100] });
    expect(model.updateClip('clip', { positions: undefined })).toBe(true);
    expect(clip().positions).toBeUndefined();
    // Removing a part takes it out of its clip (and the clip, if it had only that part).
    model.removePart(b);
    expect(model.asset.config.clips.map(item => item.id)).toEqual(['clip']);
    expect(model.removeClip('clip')).toBe(true);
    expect(model.asset.config.clips).toEqual([]);
    // Everything undoes back to no clip at all, the document valid at each step.
    for (let k = 0; k < 60 && model.canUndo; k++) {
      model.undo();
      migrateMeshAsset(JSON.parse(JSON.stringify(model.asset)));
    }
    expect(model.asset.config.clips).toEqual([]);
    expect(model.asset.config.parts).toEqual([]);
  });

  test('poser à la main (vue) : dans la clé à l’instant montré, ajoutée au besoin ; un glisser = une étape ; hors clip : essayé seulement', () => {
    const model = editor();
    const [a, b] = model.asset.config.parts.map(part => part.id) as [string, string];
    // A part in no clip is only tried: nothing written.
    const start = model.asset;
    expect(model.posePart(a, 0.4)).toBe('try');
    expect(model.preview.get(a)).toBe(0.4);
    expect(model.asset).toBe(start);
    expect(model.posePart('absente', 0.4)).toBe(false);
    model.addClip();
    const clip = () => model.asset.config.clips[0]!;
    // In a clip, a time must be shown first.
    expect(model.posePart(a, 0.3)).toBe(false);
    expect(model.message).toMatch(/montrez d’abord un instant/);
    // On a key (1 s): that key, the drag one step, the view following.
    model.previewClip('clip', 1);
    for (const value of [0.9, 0.8, 0.7]) expect(model.posePart(a, value, 'pose-1')).toBe('key');
    model.seal();
    expect(clip().keys[1]!.shares).toEqual([0.7, 1]);
    expect(model.preview.get(a)).toBeCloseTo(0.7, 9);
    expect(model.undoLabel).toBe('Poser une pièce');
    model.undo();
    expect(clip().keys[1]!.shares).toEqual([1, 1]);
    // Between keys (0.25 s): a key added there with the pose shown, arriving as the stretch it cuts.
    model.previewClip('clip', 0.25);
    const shown = clipShares(clip(), 0.25).get(b)!;
    for (const value of [0.5, 0.6, 2]) model.posePart(b, value, 'pose-2');
    model.seal();
    expect(clip().keys).toHaveLength(3);
    expect(clip().keys[1]).toEqual({ at: 0.25, shares: [Math.round(shown * 1000) / 1000, 1], ease: 'smooth' });
    model.undo();
    expect(clip().keys).toHaveLength(2);
    // Past the end: the clip gets longer.
    model.previewClip('clip', 2.5);
    expect(model.posePart(a, 0, 'pose-3')).toBe('key');
    expect(clipDuration(clip())).toBe(2.5);
    expect(clip().keys[2]).toEqual({ at: 2.5, shares: [0, 1], ease: 'smooth' });
    // « Essayer » on a part of the clip forgets the time shown; leaving Configuration too.
    model.setPreview(b, 0.2);
    expect(model.posePart(a, 0.5)).toBe(false);
    model.setMode('configure');
    model.previewClip('clip', 1);
    model.setMode('assemble');
    expect(model.clipShown).toBeUndefined();
    // Key limit: no key added past 16, an existing key still posed.
    model.setMode('configure');
    for (let k = 3; k < 16; k++) model.addClipKey('clip', 2.5 + k);
    expect(clip().keys).toHaveLength(16);
    model.previewClip('clip', 0.3);
    expect(model.posePart(a, 0.5)).toBe(false);
    expect(model.message).toMatch(/Au plus 16 clés/);
    model.previewClip('clip', 1);
    expect(model.posePart(a, 0.5)).toBe('key');
    migrateMeshAsset(JSON.parse(JSON.stringify(model.asset)));
  });

  test('publié depuis l’atelier : le clip joue dans le modèle compilé', async () => {
    const model = editor();
    model.addClip();
    model.updateClip('clip', { input: 'loop' });
    const compiled = await compileAssetGlb(model.asset);
    expect(compiled.manifest.clips).toEqual([{ id: 'clip', name: 'clip', input: 'loop' }]);
    const analysed = await analyseModel(buffer(compiled.bytes), 'boite.glb', compiled.manifest);
    try {
      const rig = new ModelRig(analysed.scene, compiled.manifest, analysed.animations);
      expect(rig.empty).toBe(false);
      rig.update(true, undefined, 0);
      expect(rig.update(true, undefined, 0.25).changed).toBe(true);
      expect(rig.describe()).toBe('clip=0.25');
    } finally {
      analysed.dispose();
    }
  });
});
