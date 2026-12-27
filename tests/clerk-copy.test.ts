import { Box3, Matrix4, Vector3 } from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import { clerkEnds, entityMotions, gestureKeysFor, publishedEnds, refitParts } from '../src/content/clerk-copy';
import { CLERK_PARTS, partShareOf } from '../src/content/clerk-parts';
import { CLERK_JOINTS, jointShare } from '../src/content/kit-joints';
import { worldMatrix, type MeshAsset } from '../src/content/mesh-asset';
import { posedMatrices } from '../src/content/mesh-asset-parts';
import type { Animations } from '../src/content/animation/schema';
import type { Entity } from '../src/content/room';
import { analyseModel, ImportedModels } from '../src/rendering/imported-model';
import { clerkGestureKeys } from '../src/rendering/kit/assets-decor-40';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { kitRigs, type RigWork } from '../src/rendering/kit/rigs';
import { clerkAsset } from '../src/rendering/mesh-asset/clerk-source';
import { compileAssetGlb } from '../src/rendering/mesh-asset/glb';

/** Lot CLERK-3 (docs/197 § 8): CLERK opened in Meshs with its joints; a published copy goes on with its work. */
beforeAll(async () => {
  class NodeFileReader {
    result: ArrayBuffer | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob) { void blob.arrayBuffer().then(buffer => { this.result = buffer; this.onloadend?.(); }); }
  }
  globalThis.FileReader ??= NodeFileReader as unknown as typeof FileReader;
  await loadKitAssets(['clerk-station']);
});

const NOW = '2026-12-26T00:00:00.000Z', ID = 'ast-0123456789abcdef', MODEL = 'mdl-00000000000000c1';
const SIZE: [number, number, number] = [2.66, 2.23, 1.82];
const make = () => clerkAsset(ID, NOW, { color: '#e9ad20', solid: true }).asset;
const counter = (over: Partial<Entity> = {}) => ({ id: 'clerk', label: 'CLERK', position: [0, 1.115, 0], size: SIZE, color: '#e9ad20', solid: true, model: 'clerk-station', mechanism: { type: 'clerk', range: 1.6 }, ...over }) as unknown as Entity;
/** The place of the hands of a copy, from its asset posed at `shares`. */
const node = (asset: MeshAsset, id: string) => asset.config.parts.find(part => part.id === id)!.node;

async function published(asset: MeshAsset) {
  const { bytes, manifest } = await compileAssetGlb(asset);
  const model = await analyseModel(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, 'clerk.glb', manifest);
  expect(model.report.errors).toEqual([]);
  const library = new ImportedModels();
  library.add(MODEL, model, manifest);
  return { library, manifest };
}
const work = (gesture: string, seconds: number): RigWork => ({ on: true, clerk: { phase: 'work', seconds: 0, text: 'OCCUPE', robot: [0, 0, 9], far: false, hidden: false, still: true, gesture: { id: gesture, seconds } } }) as unknown as RigWork;
/** The copy at a counter, moved by the game's CLERK. */
function atCounter(library: ImportedModels) {
  const { object, rig, model } = library.instantiate(counter({ importedModel: MODEL }))!;
  const mover = kitRigs['clerk-station']!({ size: SIZE, color: '#e9ad20', home: 1.115, takesOff: false, model });
  object.position.set(0, 1.115, 0);
  object.updateMatrixWorld(true);
  const place = (id: string) => { object.updateMatrixWorld(true); return new Vector3().setFromMatrixPosition(rig!.partNode(id)!.matrixWorld); };
  return { object, rig: rig!, mover, place, share: (id: string) => Number(new RegExp(`(?:^| )${id}=(-?[\\d.]+)`).exec(rig!.describe())![1]) };
}

describe('CLERK dans Meshs', () => {
  test('ses 21 pièces mobiles, à la pose et à la taille du kit', () => {
    const asset = make();
    expect(asset.config.parts.map(part => part.id).sort()).toEqual(CLERK_PARTS.map(part => part.id).sort());
    expect(asset.config.parts).toHaveLength(21);
    const box = new Box3(), point = new Vector3(), matrix = new Matrix4();
    for (const item of asset.nodes) {
      if (!item.mesh) continue;
      matrix.fromArray(worldMatrix(asset, item.id));
      for (let v = 0; v < item.mesh.positions.length; v += 3) box.expandByPoint(point.fromArray(item.mesh.positions, v).applyMatrix4(matrix));
    }
    const kit = new Box3().setFromArray(buildKitAsset('clerk-station', { size: SIZE, color: '#e9ad20' }).body.positions).translate(new Vector3(0, SIZE[1] / 2, 0));
    for (const side of ['min', 'max'] as const) box[side].toArray().forEach((value, k) => expect(Math.abs(value - kit[side].toArray()[k]!)).toBeLessThan(0.01));
  });

  test('chaque pièce va du min au max de son articulation, 0 à la pose de travail', () => {
    const asset = make();
    for (const kit of CLERK_PARTS) {
      const part = asset.config.parts.find(item => item.id === kit.id)!;
      expect(partShareOf(kit, part, kit.joint.from)).toBeCloseTo(0, 3);
      expect(partShareOf(kit, part, kit.joint.to)).toBeCloseTo(1, 3);
      expect(partShareOf(kit, part, 1e4 * kit.sign)).toBe(kit.sign > 0 ? 1 : 0);
    }
  });

  test('« Au repos : à la pose modelée » : le modèle publié garde sa pose et sa boîte', async () => {
    const { library, manifest } = await published(make());
    expect(manifest.size.map((value, k) => Math.abs(value - SIZE[k]!) < 0.03)).toEqual([true, true, true]);
    const { object, rig } = library.instantiate({ ...counter({ importedModel: MODEL }), mechanism: { type: 'articulated' } } as unknown as Entity)!;
    object.updateMatrixWorld(true);
    const hand = new Vector3().setFromMatrixPosition(rig!.partNode('poignet-droit-tourne')!.matrixWorld);
    const asset = make(), modelled = worldMatrix(asset, node(asset, 'poignet-droit-tourne'));
    // Drawn in the box of the object, a centimetre taller than the model.
    expect(Math.abs(hand.y + SIZE[1] / 2 - modelled[13]!)).toBeLessThan(0.015);
    // Without a number, it stays there.
    expect(rig!.update(undefined, undefined, 5).changed).toBe(false);
    library.dispose();
  });
});

describe('une copie de CLERK à son guichet', () => {
  test('elle suit les gestes du jeu : ses mains vont où vont celles du kit', async () => {
    const { library } = await published(make());
    const copy = atCounter(library);
    for (const [gesture, at] of [['wave', 0.85], ['stamp', 0.8], ['file', 9], ['dance', 1.2]] as const) {
      copy.mover.update(copy.object, at + 100, work(gesture, at));
      // The same instant as keys of the kit's joints, posed on the asset.
      const asset = make(), shares = new Map<string, number>();
      for (const kit of CLERK_PARTS) {
        const keys = clerkGestureKeys(gesture).find(track => track.part === kit.joint.id)!.keys, next = keys.findIndex(key => key[0] >= at);
        const b = keys[next < 0 ? keys.length - 1 : next]!, a = keys[Math.max(0, (next < 0 ? keys.length : next) - 1)]!;
        shares.set(kit.id, b[0] > a[0] ? a[1] + (b[1] - a[1]) * (at - a[0]) / (b[0] - a[0]) : b[1]);
      }
      const posed = posedMatrices(asset, shares);
      for (const id of ['poignet-droit-tourne', 'poignet-gauche-tourne', 'tete-incline']) {
        const [x, y, z] = posed.get(node(asset, id))!.slice(12, 15) as [number, number, number], real = copy.place(id);
        expect(real.distanceTo(new Vector3(x, y, z)), `${gesture} ${id}`).toBeLessThan(0.08);
      }
    }
    copy.mover.dispose();
    library.dispose();
  });

  test('elle montre la sortie bras levé, la pince de haut en bas, du côté de la sortie (greg, 2026-12-27)', async () => {
    const { library } = await published(make());
    const copy = atCounter(library);
    for (const [exit, near, other] of [[[-1.6, 0.4, 2], 'droit', 'gauche'], [[1.6, 0.4, 2], 'gauche', 'droit']] as const) {
      /** The way of the claws, from the wrist to between the fingers, against the way to the exit. */
      const at = (gesture: string, seconds: number) => {
        const now = work(gesture, seconds);
        copy.mover.update(copy.object, 200 + seconds + (near === 'droit' ? 0 : 50), { ...now, clerk: { ...now.clerk!, exit } } as RigWork);
        const wrist = copy.place(`poignet-${near}-tourne`), way = copy.place(`pince-${near}`).add(copy.place(`pince-${near}-2`)).multiplyScalar(0.5).sub(wrist).normalize();
        return { wrist, way, off: way.angleTo(new Vector3(...exit).sub(wrist)) * 180 / Math.PI, other: copy.place(`poignet-${other}-tourne`).y };
      };
      const shoulder = 1.4;
      for (const seconds of [1, 1.8, 2.3, 3]) {
        const down = at('point', seconds);
        expect(down.wrist.y, `${near} ${seconds} s`).toBeGreaterThan(shoulder);
        expect(down.off, `${near} ${seconds} s`).toBeLessThan(8);
        expect(down.other).toBeLessThan(shoulder - 0.05);
      }
      for (const seconds of [1.55, 2.05, 2.55]) expect(at('point', seconds).way.y).toBeGreaterThan(at('point', 1).way.y + 0.6);
      // « Ouste »: hanging claws, thrown out to the exit, twice.
      for (const [cocked, thrown] of [[0.45, 0.8], [1.2, 1.6]] as const) {
        const [before, after] = [at('shoo', cocked), at('shoo', thrown)];
        expect(before.way.y).toBeLessThan(-0.6);
        expect(after.way.y).toBeGreaterThan(0.2);
        expect((after.wrist.x - before.wrist.x) * Math.sign(exit[0])).toBeGreaterThan(0.2);
      }
    }
    copy.mover.dispose();
    library.dispose();
  });

  test('une limite réglée dans Meshs l’arrête', async () => {
    const asset = make();
    const limited = { ...asset, config: { ...asset.config, parts: asset.config.parts.map(part => (part.id === 'epaule-droit-leve' ? { ...part, travel: 20 } : part)) } } as MeshAsset;
    const [free, held] = [await published(asset), await published(limited)];
    const height = ({ library }: typeof free) => { const copy = atCounter(library); copy.mover.update(copy.object, 100.85, work('wave', 0.85)); return { y: copy.place('poignet-droit-plie').y, share: copy.share('epaule-droit-leve') }; };
    expect(height(held).share).toBe(1);
    expect(height(free).y - height(held).y).toBeGreaterThan(0.2);
  });

  test('une animation tient ses pièces, le reste continue ; la feuille reste au jeu', async () => {
    const { library, manifest } = await published(make());
    const copy = atCounter(library);
    copy.mover.pose!('tete-tourne', 0.25);
    copy.mover.pose!('feuille', 1);
    copy.mover.update(copy.object, 100.85, work('wave', 0.85));
    expect(copy.share('tete-tourne')).toBe(0.25);
    expect(copy.place('poignet-droit-plie').y).toBeGreaterThan(1.3);
    copy.mover.release!('tete-tourne');
    copy.mover.update(copy.object, 101.85, work('nod', 0));
    expect(copy.share('tete-tourne')).not.toBe(0.25);
    const motions = entityMotions(counter({ importedModel: MODEL }), manifest)!;
    expect(motions).toHaveLength(24);
    expect(motions.find(motion => motion.id === 'tete-tourne')).toMatchObject({ name: 'Tête, tourne', group: 'Buste et tête' });
    expect(motions.filter(motion => motion.range?.unit === '%').map(motion => motion.id)).toEqual(['feuille', 'classeur', 'classeur-pose']);
  });
});

describe('gestes et animations sur une copie aux autres limites', () => {
  test('sans limite changée, un geste garde ses clés ; sinon il garde ses angles', async () => {
    const keys = clerkGestureKeys('wave'), { manifest } = await published(make());
    const same = gestureKeysFor(keys, manifest);
    keys.forEach(({ part, keys: list }, k) => list.forEach(([, share], n) => expect(same[k]!.keys[n]![1], part).toBeCloseTo(share, 2)));
    const joint = CLERK_JOINTS.find(item => item.id === 'tete-tourne')!;
    const after = new Map([...publishedEnds(manifest), ['tete-tourne', [-62, 118] as const]]);
    const clips = { clips: [{ id: 'a', tracks: [{ id: 't', type: 'keys', targets: ['clerk'], property: 'model.part', part: 'tete-tourne', keys: [{ t: 0, v: jointShare(joint, 90) }, { t: 1, v: jointShare(joint, -90) }] }] }] } as unknown as Animations;
    const [first, last] = (refitParts(clips, new Set(['clerk']), clerkEnds, after).clips[0]!.tracks[0] as unknown as { keys: { v: number }[] }).keys;
    // 0 to 180° of the head now: 90° is its middle, −90° stops at 0.
    expect(first!.v).toBeCloseTo(0.5, 3);
    expect(last!.v).toBe(0);
    expect(refitParts(clips, new Set(['autre']), clerkEnds, after)).toBe(clips);
  });
});
