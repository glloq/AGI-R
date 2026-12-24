import { beforeAll, describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { meshAssetSchema, type MeshAsset } from '../src/content/mesh-asset';
import { diagnose } from '../src/geometry/diagnostics';
import { allEdges } from '../src/geometry/edges';
import { bounds, type EditableMesh, type Vec3, edgeKey } from '../src/geometry/mesh';
import { primitives, type PrimitiveId } from '../src/geometry/primitives';
import { modelManifestSchema } from '../src/content/model-manifest';
import { levelPalette } from '../src/content/mesh-palette';
import { MAX_LEVEL_PALETTE } from '../src/content/room';
import { analyseModel } from '../src/rendering/imported-model';
import { blenderAssetGlb, compileAssetGlb, editableFromGlb, embeddedAsset } from '../src/rendering/mesh-asset/glb';
import { compileFor } from '../src/rendering/mesh-asset/three-asset';

/**
 * Robustness of the Meshs atelier (docs/53 § 22): long random sequences of the commands the
 * toolbox, the inspector and the view call, on random selections, with the invariants every
 * document must keep after each of them:
 * - the document passes its schema (what the store would refuse to save);
 * - every mesh is well formed (finite positions, corners in range, per-corner data of the right
 *   length, unique face ids below `nextFace`) and compiles to finite buffers;
 * - a closed mesh stays closed through the operations that cannot open it;
 * - the selection only names what exists;
 * - no command throws (a refusal is a message, never a JavaScript error);
 * - undo walks back through every document exactly, redo forwards again.
 * Seeded: a failure names its seed and step, and replays the same.
 */

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function editor() {
  let n = 0;
  let clock = 0;
  // Each command far from the previous one in time: no step merges with another.
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-06T00:00:00.000Z', clock: () => (clock += 10_000) });
}

/** JavaScript errors reported as if they were refusals. */
const CRASH = /undefined|null|NaN|is not a function|is not iterable|Cannot read|Cannot set|Maximum call stack|Invalid array length|out of range/i;

function wellFormed(mesh: EditableMesh, where: string) {
  const count = mesh.positions.length / 3;
  expect(Number.isInteger(count), `${where}: positions par 3`).toBe(true);
  expect(mesh.positions.every(Number.isFinite), `${where}: positions finies`).toBe(true);
  const ids = new Set<number>();
  for (const face of mesh.faces) {
    expect(face.verts.length, `${where}: face ${face.id} a au moins 3 coins`).toBeGreaterThanOrEqual(3);
    expect(face.verts.every(v => Number.isInteger(v) && v >= 0 && v < count), `${where}: coins de la face ${face.id} dans les sommets`).toBe(true);
    expect(new Set(face.verts).size, `${where}: face ${face.id} sans coin répété`).toBe(face.verts.length);
    if (face.corners) expect(face.corners.length, `${where}: couleurs par coin de la face ${face.id}`).toBe(face.verts.length);
    if (face.uvs) {
      expect(face.uvs.length, `${where}: UV de la face ${face.id}`).toBe(face.verts.length * 2);
      expect(face.uvs.every(Number.isFinite), `${where}: UV finies`).toBe(true);
    }
    expect(face.id < mesh.nextFace && !ids.has(face.id), `${where}: id de face ${face.id} unique et sous nextFace`).toBe(true);
    ids.add(face.id);
  }
}

function meshes(model: MeshEditorModel) {
  return model.asset.nodes.flatMap(node => {
    const mesh = model.meshOf(node.id);
    return mesh ? [{ id: node.id, mesh }] : [];
  });
}

/**
 * Closed, and a real solid: no two faces on the same corners. A double-sided plate (« Boucher » on
 * a single face gives one) passes `closed` with no volume; cutting it across makes an edge of four
 * faces, as it must.
 */
const closedCache = new WeakMap<EditableMesh, boolean>();
function closedOf(mesh: EditableMesh) {
  let closed = closedCache.get(mesh);
  if (closed === undefined) closedCache.set(mesh, closed = solid(mesh));
  return closed;
}
function solid(mesh: EditableMesh) {
  if (!mesh.faces.length || !diagnose(mesh).closed) return false;
  const seen = new Set<string>();
  for (const face of mesh.faces) {
    const key = [...face.verts].sort((a, b) => a - b).join(',');
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

/** Operations that never open a closed mesh: what they do to its faces keeps every edge shared by two. */
const KEEPS_CLOSED = new Set(['boolean', 'simplify', 'extrude', 'inset', 'subdivide', 'loopCut', 'loopView', 'slide', 'bevel', 'bevelPoints', 'knife', 'knifePath', 'move', 'rotate', 'scale', 'paint', 'replaceColor', 'brush', 'smooth', 'project', 'pushPull', 'transform', 'pivot', 'snap']);

type Step = { name: string; run: () => void };

function steps(model: MeshEditorModel, next: () => number): Step[] {
  const pick = <T,>(list: readonly T[]): T | undefined => (list.length ? list[Math.floor(next() * list.length)] : undefined);
  const amount = (min: number, max: number) => Math.round((min + next() * (max - min)) * 1000) / 1000;
  const axis = () => Math.floor(next() * 3) as 0 | 1 | 2;
  const ids: PrimitiveId[] = ['box', 'cylinder', 'cone', 'prism', 'pyramid', 'icosphere', 'tube', 'torus', 'profile-l', 'ramp', 'gear', 'sphere', 'plane'];
  const active = () => model.activeMesh;
  /** Chooses a node with its own geometry (not a group, not a reference). */
  const focus = () => {
    const node = pick(model.asset.nodes.filter(item => item.mesh));
    if (!node) return undefined;
    model.select([node.id]);
    return model.activeMesh;
  };
  const faces = (min: number, max: number) => {
    const mesh = focus();
    if (!mesh || !model.selection.active || !mesh.faces.length) return false;
    model.setMode('model');
    model.setElement('face');
    const start = Math.floor(next() * mesh.faces.length);
    const count = Math.min(mesh.faces.length, min + Math.floor(next() * (max - min + 1)));
    // Neighbouring ids are usually neighbouring faces: a patch rather than scattered faces.
    const chosen = Array.from({ length: count }, (_, k) => mesh.faces[(start + k) % mesh.faces.length]!.id);
    model.selectElements(model.selection.active, chosen, []);
    return true;
  };
  const vertices = (min: number, max: number) => {
    const mesh = focus();
    if (!mesh || !model.selection.active) return false;
    model.setMode('model');
    model.setElement('vertex');
    const used = [...new Set(mesh.faces.flatMap(face => face.verts))];
    const count = Math.min(used.length, min + Math.floor(next() * (max - min + 1)));
    const start = Math.floor(next() * Math.max(1, used.length));
    model.selectElements(model.selection.active, [], Array.from({ length: count }, (_, k) => used[(start + k) % used.length]!));
    return count > 0;
  };
  const edges = (min: number, max: number) => {
    const mesh = focus();
    if (!mesh || !model.selection.active) return false;
    model.setMode('model');
    model.setElement('edge');
    const all = allEdges(mesh);
    if (!all.length) return false;
    const count = min + Math.floor(next() * (max - min + 1));
    const chosen = Array.from({ length: count }, () => pick(all)!);
    model.selectElements(model.selection.active, [], [], false, [...new Set(chosen)]);
    if (next() < 0.3) model.selectLoop(next() < 0.5 ? 'loop' : 'ring');
    return true;
  };
  return [
    { name: 'add', run: () => { if (model.asset.nodes.length < 6) model.addPrimitive(pick(ids)!, {}, [amount(-1, 1), 0, amount(-1, 1)]); } },
    { name: 'selectNode', run: () => { const node = pick(model.asset.nodes); if (node) model.select([node.id], next() < 0.2); } },
    { name: 'mode', run: () => model.setMode(pick(['assemble', 'model', 'paint', 'optimize', 'configure', 'game'] as const)!) },
    { name: 'element', run: () => { if (model.mode === 'model') model.setElement(pick(['vertex', 'edge', 'face'] as const)!); } },
    { name: 'selectFaces', run: () => {
      const mesh = active();
      if (!mesh || !model.selection.active) return;
      const faces = mesh.faces.filter(() => next() < 0.25).map(face => face.id).slice(0, 6);
      model.selectElements(model.selection.active, faces, []);
    } },
    { name: 'selectVertices', run: () => {
      const mesh = active();
      if (!mesh || !model.selection.active) return;
      const used = [...new Set(mesh.faces.flatMap(face => face.verts))];
      model.selectElements(model.selection.active, [], used.filter(() => next() < 0.15).slice(0, 6));
    } },
    { name: 'selectEdges', run: () => {
      const mesh = active();
      if (!mesh || !model.selection.active || model.mode !== 'model') return;
      model.setElement('edge');
      const edge = pick(allEdges(mesh));
      if (edge !== undefined) model.selectElements(model.selection.active, [], [], false, [edge]);
    } },
    { name: 'selectLoop', run: () => { if (model.edges.length) model.selectLoop(next() < 0.5 ? 'loop' : 'ring'); } },
    { name: 'selectAll', run: () => model.selectAll() },
    { name: 'selectLinked', run: () => model.selectLinked() },
    // Modelling commands with what an author does first: a mesh chosen, the mode, the elements.
    { name: 'extrude', run: () => { if (faces(1, 4)) model.extrude(amount(0.01, 0.3)); } },
    { name: 'inset', run: () => { if (faces(1, 4)) model.inset(amount(0.005, 0.05)); } },
    // « Symétrie X » of Modélisation: the images follow the moves, turns, scales, pushes and slides.
    { name: 'modelMirror', run: () => model.setModelMirror(!model.modelMirror) },
    { name: 'mirrorAxis', run: () => model.setMirrorAxis(Math.floor(next() * 3) as 0 | 1 | 2) },
    { name: 'symmetrize', run: () => { if (next() < 0.5) vertices(0, 3); model.symmetrize(); } },
    { name: 'selectMirror', run: () => { if (next() < 0.5 ? faces(1, 3) : vertices(1, 3)) model.selectMirror(); } },
    { name: 'pushPull', run: () => { if (faces(1, 3)) model.pushPull(amount(-0.05, 0.2)); } },
    { name: 'move', run: () => { if (next() < 0.5 ? faces(1, 4) : vertices(1, 6)) model.moveElements([amount(-0.2, 0.2), amount(-0.2, 0.2), amount(-0.2, 0.2)]); } },
    { name: 'rotate', run: () => { if (faces(1, 6)) model.rotateElements(axis(), amount(-90, 90)); } },
    { name: 'scale', run: () => { if (next() < 0.5 ? faces(1, 4) : vertices(2, 6)) model.scaleElements([amount(0.5, 1.5), amount(0.5, 1.5), amount(0.5, 1.5)]); } },
    { name: 'subdivide', run: () => { if (edges(1, 3)) model.subdivideEdges(1 + Math.floor(next() * 3)); } },
    { name: 'loopCut', run: () => {
      if (!edges(1, 1)) return;
      // At the middle or elsewhere; sometimes moved right after (the same undo step).
      model.setLoopCutPosition(next() < 0.5 ? 0.5 : amount(0, 1));
      if (model.loopCut() && next() < 0.4) model.setLoopCutPosition(amount(0, 1));
    } },
    { name: 'loopView', run: () => {
      // From the view: any edge of the active mesh, in any of Point / Arête / Face, at a share.
      const mesh = model.activeMesh;
      if (!mesh || model.mode !== 'model') return;
      model.setElement(pick(['vertex', 'edge', 'face'] as const)!);
      // One loop or several (the wheel), set before or right after the cut.
      model.setLoopCutCount(next() < 0.6 ? 1 : 1 + Math.floor(next() * 4));
      // « Écart » of several loops, set before or right after the cut (16 packed loops too).
      if (next() < 0.3) model.setLoopCutSpread(amount(0, 1));
      if (next() < 0.05 && mesh.faces.length < 120) model.setLoopCutCount(16);
      if (model.loopCutThrough(pick(allEdges(mesh))!, amount(0, 1))) {
        if (next() < 0.3) model.setLoopCutPosition(amount(0, 1));
        else if (next() < 0.3) model.setLoopCutCount(1 + Math.floor(next() * 4));
        else if (next() < 0.3) model.setLoopCutSpread(amount(0, 1));
      }
    } },
    { name: 'slide', run: () => {
      if (!edges(1, 4)) return;
      // A drag of the slider: one to three positions, then released.
      for (let i = 1 + Math.floor(next() * 3); i > 0; i--) model.slideEdges(amount(-1, 1));
      model.endSlide();
      model.seal();
    } },
    { name: 'dissolve', run: () => { if (edges(1, 3)) model.dissolveEdges(); } },
    { name: 'bevel', run: () => { if (edges(1, 4)) model.bevel(pick([0.005, 0.02, 0.05, 0.2])!, next() < 0.4 ? 1 + Math.floor(next() * 4) : 1); } },
    { name: 'bevelPoints', run: () => { if (vertices(1, 4)) model.bevel(pick([0.005, 0.02, 0.05, 0.2])!); } },
    { name: 'knife', run: () => {
      // Sometimes limited to some faces (Face mode), sometimes to a band of the plane (the drawn line).
      if (next() < 0.3) { if (!faces(1, 4)) return; } else {
        if (!focus() || !model.selection.active) return;
        model.setMode('model');
        model.setElement(pick(['vertex', 'edge'] as const)!);
      }
      const mesh = model.activeMesh;
      const box = mesh && bounds(mesh);
      if (!box) return;
      const point = box.min.map((value, k) => value + next() * (box.max[k]! - value)) as Vec3;
      const normal: Vec3 = [next() - 0.5, next() - 0.5, next() - 0.5];
      const limit = next() < 0.5 ? undefined : (p: Vec3) => p[0] - point[0] + p[2] - point[2] < 0.2;
      model.knife({ point, normal }, limit);
    } },
    { name: 'knifePath', run: () => {
      // A line of two to four segments, each bounded to a band of its plane, in one step.
      if (next() < 0.3) { if (!faces(1, 4)) return; } else {
        if (!focus() || !model.selection.active) return;
        model.setMode('model');
        model.setElement(pick(['vertex', 'edge', 'face'] as const)!);
      }
      const mesh = model.activeMesh;
      const box = mesh && bounds(mesh);
      if (!box) return;
      const cuts = Array.from({ length: 2 + Math.floor(next() * 3) }, () => {
        const point = box.min.map((value, k) => value + next() * (box.max[k]! - value)) as Vec3;
        const normal: Vec3 = [next() - 0.5, next() - 0.5, next() - 0.5];
        const reach = amount(0.05, 0.4);
        return { plane: { point, normal }, keep: (p: Vec3) => Math.abs(p[0] - point[0]) + Math.abs(p[2] - point[2]) < reach };
      });
      model.knifePath(cuts);
    } },
    { name: 'connect', run: () => {
      const mesh = focus();
      const face = mesh && pick(mesh.faces.filter(item => item.verts.length >= 4));
      if (!face || !model.selection.active) return;
      model.setMode('model');
      model.setElement('vertex');
      model.selectElements(model.selection.active, [], [face.verts[0]!, face.verts[2]!]);
      model.connectVertices();
    } },
    { name: 'reselect', run: () => {
      // Inverser, Agrandir, Réduire on what the mode chooses (faces, edges, points, or elements).
      const roll = next();
      if (roll < 0.34) model.invertSelection(); else model.growSelection(roll < 0.67);
    } },
    { name: 'delete', run: () => { if (next() < 0.3 && faces(1, 2)) model.deleteElements(); } },
    { name: 'separate', run: () => { if (model.asset.nodes.length < 8 && faces(1, 3)) model.separate(); } },
    { name: 'flip', run: () => model.flip() },
    { name: 'smooth', run: () => model.smooth(next() < 0.5) },
    { name: 'mirrorGeometry', run: () => model.mirrorGeometry(axis()) },
    { name: 'weld', run: () => model.weld(amount(0.0005, 0.02)) },
    { name: 'fill', run: () => model.fill() },
    { name: 'flatten', run: () => model.flatten(axis()) },
    { name: 'separate', run: () => model.separate() },
    { name: 'paint', run: () => { model.setColor(Math.floor(next() * 0xffffff)); model.paint(next() < 0.3 ? 'object' : 'selection'); } },
    // Booleans (docs/53 § 7.3 septies): two meshes, an operation, the tool kept or not; refused
    // (with a message) for an open, locked or protected mesh, or when nothing would be left.
    { name: 'boolean', run: () => {
      const meshes = model.asset.nodes.filter(node => node.kind === 'mesh' && !node.asset);
      if (meshes.length < 2) return;
      const a = pick(meshes)!;
      const b = pick(meshes.filter(node => node.id !== a.id))!;
      model.setMode('assemble');
      model.select([b.id, a.id]);
      if (next() < 0.3) model.setKeepBooleanTool(!model.keepBooleanTool);
      model.boolean(pick(['union', 'difference', 'intersection'] as const)!);
    } },
    // Palette fixée du niveau (v52): fixed, grown, shrunk, released at random; what is written stays valid.
    { name: 'levelPalette', run: () => {
      model.writeRoomPalette ??= colors => {
        if (colors && (!colors.length || colors.length > MAX_LEVEL_PALETTE || new Set(colors).size !== colors.length || colors.some(item => !/^#[0-9a-f]{6}$/.test(item)))) throw new Error(`palette invalide ${colors.join()}`);
        return levelPalette({ entities: [], ...(colors ? { palette: colors } : {}) });
      };
      model.setColor(Math.floor(next() * 0xffffff));
      model.editPalette(pick(['fix', 'add', 'add', 'remove', 'release'] as const)!);
    } },
    { name: 'replaceColor', run: () => { if (faces(1, 2)) { model.setColor(Math.floor(next() * 0xffffff)); model.replaceColor(); } } },
    { name: 'brush', run: () => {
      const mesh = active();
      const face = mesh && pick(mesh.faces);
      // Sometimes with a radius round a point of the asset (lot « pinceau à rayon »).
      model.setBrushRadius(next() < 0.3 ? amount(0, 0.5) : 0);
      // « Symétrie X » on or off (the image on the other side of the asset's X = 0).
      if (next() < 0.25) model.setPaintMirror(!model.paintMirror);
      if (face && model.selection.active) model.brush(model.selection.active, face.id, next() < 0.5 ? face.verts[0] : undefined, undefined, [amount(-0.5, 0.5), amount(-0.5, 0.5), amount(-0.5, 0.5)]);
    } },
    { name: 'snap', run: () => model.snapToPalette() },
    { name: 'project', run: () => model.project(pick(['box', 'planar-x', 'planar-y', 'planar-z', 'cylinder'] as const)!) },
    { name: 'unwrap', run: () => model.unwrap() },
    { name: 'seams', run: () => {
      const mesh = active();
      const face = mesh && pick(mesh.faces);
      if (!face || !model.selection.active) return;
      const i = Math.floor(next() * face.verts.length);
      model.selectElements(model.selection.active, [], [], false, [edgeKey(face.verts[i]!, face.verts[(i + 1) % face.verts.length]!)]);
      model.cutSeams(next() < 0.6);
    } },
    { name: 'arrangeUv', run: () => model.arrangeUv(pick(['turn', 'mirror', 'fill', 'pack'] as const)!) },
    { name: 'clearUv', run: () => model.clearUv() },
    { name: 'transform', run: () => model.moveSelection([amount(-0.3, 0.3), 0, amount(-0.3, 0.3)]) },
    { name: 'rotateSelection', run: () => model.rotateSelection(axis(), amount(-45, 45)) },
    { name: 'scaleSelection', run: () => model.scaleSelection([amount(0.6, 1.4), amount(0.6, 1.4), amount(0.6, 1.4)]) },
    { name: 'duplicate', run: () => { if (model.asset.nodes.length < 8) model.duplicate(next() < 0.5); } },
    { name: 'group', run: () => model.group() },
    { name: 'ungroup', run: () => model.ungroup() },
    { name: 'merge', run: () => model.merge() },
    { name: 'applyTransform', run: () => model.applyTransform() },
    { name: 'mirrorCopy', run: () => { if (model.asset.nodes.length < 8) model.mirrorCopy(axis(), next() < 0.5); } },
    { name: 'array', run: () => { if (model.asset.nodes.length < 6) model.array(next() < 0.5 ? 'linear' : 'circular', 2 + Math.floor(next() * 2)); } },
    { name: 'drop', run: () => model.dropToGround() },
    { name: 'align', run: () => model.align(axis(), pick(['min', 'center', 'max'] as const)!) },
    { name: 'origin', run: () => model.originToBase() },
    { name: 'clean', run: () => model.clean() },
    { name: 'simplify', run: () => model.simplify(pick([0.75, 0.5, 0.25, 0.1])!, pick([0.002, 0.01, 0.03, 0.08])!) },
    { name: 'part', run: () => {
      if (next() < 0.4) { model.addPart(); return; }
      const part = pick(model.asset.config.parts ?? []);
      if (!part) return;
      // Notches of a part moved by a number (document v4), or none, or the part removed.
      if (next() < 0.5) model.updatePart(part.id, { input: 'value', positions: next() < 0.3 ? undefined : { table: Array.from({ length: 1 + Math.floor(next() * 5) }, () => Math.round(amount(-50, 150))) } });
      else model.removePart(part.id);
    } },
    { name: 'clip', run: () => {
      // Clips (document v6): new, keys added, moved, set (shares, arrival), removed; parts in and out; preview.
      const clip = pick(model.asset.config.clips);
      const roll = next();
      if (!clip || roll < 0.2) { model.addClip(); return; }
      const index = Math.floor(next() * clip.keys.length);
      if (roll < 0.35) model.addClipKey(clip.id, next() < 0.5 ? undefined : amount(0, 32));
      else if (roll < 0.5) model.setClipKey(clip.id, index, { at: amount(-1, 35) });
      else if (roll < 0.62) model.setClipKey(clip.id, index, { shares: { [pick(clip.parts)!]: amount(-0.2, 1.2) } }, next() < 0.5 ? 'clip-drag' : undefined);
      else if (roll < 0.7) model.setClipKey(clip.id, index, { ease: pick(['smooth', 'linear', 'snap'] as const)! });
      else if (roll < 0.78) model.removeClipKey(clip.id, index);
      else if (roll < 0.86) model.setClipPart(clip.id, pick(model.asset.config.parts)?.id ?? 'x', next() < 0.5);
      else if (roll < 0.92) model.updateClip(clip.id, { input: pick(['in', 'value', 'loop'] as const)!, positions: next() < 0.5 ? undefined : { start: 0, step: 50 } });
      else if (roll < 0.96) model.previewClip(clip.id, amount(-1, 31));
      else model.removeClip(clip.id);
    } },
    { name: 'pose', run: () => {
      // A part posed by hand in the view: a clip shown at a time (or not), then a drag of a few steps.
      const part = pick(model.asset.config.parts);
      if (!part) return;
      const clip = model.asset.config.clips.find(item => item.parts.includes(part.id));
      if (clip && next() < 0.8) model.previewClip(clip.id, next() < 0.4 ? clip.keys[Math.floor(next() * clip.keys.length)]!.at : amount(0, 31));
      for (let i = 1 + Math.floor(next() * 3); i > 0; i--) model.posePart(part.id, amount(-0.3, 1.3), 'pose-drag');
      model.seal();
    } },
    { name: 'collider', run: () => { if (next() < 0.4) model.addCollider(); else model.setCollider(next() < 0.7); } },
    { name: 'pivot', run: () => {
      // A side of the box or the selection, or the « Pivot » tool's arrows (a world vector).
      if (next() < 0.6) model.placePivot(model.selection.active, pick(['center', 'left', 'right', 'bottom', 'top', 'selection'] as const)!);
      else model.movePivot([amount(-0.2, 0.2), amount(-0.2, 0.2), amount(-0.2, 0.2)], next() < 0.5 ? 'pivot-drag' : undefined);
    } },
    // Faces hidden in the view (docs/53 § 5.4 bis): never written in the document.
    { name: 'hide', run: () => {
      const document = model.asset;
      if (next() < 0.6) model.hideFaces();
      else model.revealFaces(next() < 0.5);
      expect(model.asset, 'cacher ne touche pas le document').toBe(document);
      const mesh = model.activeMesh;
      if (mesh) expect(model.hiddenCount()).toBeLessThanOrEqual(mesh.faces.length);
    } },
    { name: 'remove', run: () => { if (next() < 0.15) model.remove(); } },
    { name: 'undo', run: () => model.undo() },
    { name: 'redo', run: () => model.redo() },
  ];
}

/** Runs `count` random commands; returns the documents of the history, oldest first. */
function chaos(seed: number, count: number) {
  const model = editor();
  const next = random(seed);
  const reports: string[] = [];
  model.on(reason => { if (reason === 'message' && model.message) reports.push(model.message); });
  const list = steps(model, next);
  const checked = new WeakSet<EditableMesh>();
  model.addPrimitive('box');
  for (let index = 0; index < count; index++) {
    const step = list[Math.floor(next() * list.length)]!;
    const where = `graine ${seed}, étape ${index} (${step.name})`;
    const before = new Map(meshes(model).map(item => [item.id, closedOf(item.mesh)]));
    const document = model.asset;
    const reported = reports.length;
    expect(step.run, where).not.toThrow();
    for (const message of reports.slice(reported)) expect(message, `${where} : erreur JavaScript rapportée comme un refus`).not.toMatch(CRASH);
    const parsed = meshAssetSchema.safeParse(model.asset);
    expect(parsed.success, `${where} : ${JSON.stringify(parsed.error?.issues.slice(0, 2))}`).toBe(true);
    for (const { id, mesh } of meshes(model)) {
      // A mesh a command left as it was (same object) was checked when it was made.
      if (checked.has(mesh)) continue;
      checked.add(mesh);
      wellFormed(mesh, `${where}, nœud ${id}`);
      if (KEEPS_CLOSED.has(step.name) && model.asset !== document && before.get(id) === true) expect(closedOf(mesh), `${where}, nœud ${id} : reste fermé`).toBe(true);
      {
        const compiled = compileFor(mesh, model.asset.materials);
        for (const group of compiled.groups) {
          expect(group.positions.every(Number.isFinite) && group.normals.every(Number.isFinite), `${where} : tampons finis`).toBe(true);
          expect(group.indices.every(i => i < group.positions.length / 3), `${where} : indices dans les sommets`).toBe(true);
        }
      }
    }
    const nodes = new Set(model.asset.nodes.map(node => node.id));
    expect(model.selection.nodes.every(id => nodes.has(id)), `${where} : sélection d’objets`).toBe(true);
    for (const list of [model.selection.nodes, model.selection.faces, model.selection.vertices, model.edges] as readonly (readonly unknown[])[]) expect(new Set(list).size, `${where} : sélection sans doublon`).toBe(list.length);
    const mesh = model.activeMesh;
    if (mesh) {
      const faces = new Set(mesh.faces.map(face => face.id));
      expect(model.selection.faces.every(face => faces.has(face)), `${where} : sélection de faces`).toBe(true);
      expect(model.selection.vertices.every(v => v < mesh.positions.length / 3), `${where} : sélection de sommets`).toBe(true);
    }
  }
  return model;
}

/** Undo all the way, then redo all the way: the documents met are the same, in order. */
function walk(model: MeshEditorModel, seed: number) {
  const back: MeshAsset[] = [model.asset];
  while (model.canUndo) {
    model.undo();
    back.push(model.asset);
    expect(meshAssetSchema.safeParse(model.asset).success, `graine ${seed} : document annulé valide`).toBe(true);
  }
  for (let index = back.length - 2; index >= 0; index--) {
    model.redo();
    expect(JSON.stringify(model.asset), `graine ${seed} : rétablir ${back.length - 1 - index}`).toBe(JSON.stringify(back[index]));
  }
  // What was undone before the walk (the sequence may end with « undo ») is still there to redo.
  while (model.canRedo) {
    model.redo();
    expect(meshAssetSchema.safeParse(model.asset).success, `graine ${seed} : document rétabli valide`).toBe(true);
  }
}

describe('atelier Meshs : suites de commandes au hasard', () => {
  for (const seed of [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181, 6765, 10946]) {
    test(`graine ${seed} : 200 commandes, invariants à chaque pas, puis annuler et rétablir tout`, () => {
      const model = chaos(seed, 200);
      walk(model, seed);
    });
  }

  test('les primitives de la bibliothèque sont fermées et bien formées (point de départ des suites)', () => {
    for (const [id, spec] of Object.entries(primitives)) {
      const mesh = spec.build(Object.fromEntries(spec.params.map(param => [param.key, param.value])));
      wellFormed(mesh, id);
    }
  });
});

/**
 * The end of the chain: what a random sequence leaves is published (the catalogue's GLB, read back
 * by the importer of the rooms) and exported for Blender (read back by the atelier). Nothing is
 * lost: triangles, moving parts, the source.
 */
describe('atelier Meshs : publier ce que les suites laissent', () => {
  beforeAll(() => {
    // GLTFExporter reads its binary chunks through FileReader, absent from Node.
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
  const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

  test('sans −0 : ce qu’une commande écrit se relit du JSON à l’identique ; un mesh inchangé garde son identité (trouvé par les suites)', () => {
    const model = editor();
    model.addPrimitive('box');
    model.addPrimitive('cylinder', {}, [1, 0, 0]);
    const [box, cylinder] = model.asset.nodes;
    // What a mirror of a zero angle, a group centred on the origin or a projection through it makes.
    model.apply('−0', asset => ({
      ...asset,
      nodes: asset.nodes.map(node => (node.id !== box!.id ? node : {
        ...node, position: [-0, 0.2, 0], rotation: [-0, 0, 0],
        mesh: { ...node.mesh!, positions: node.mesh!.positions.map((value, k) => (k === 0 ? -0 : value)), faces: node.mesh!.faces.map(face => ({ ...face, uvs: face.verts.flatMap(() => [-0, 0.5]) })) },
      })),
    }));
    expect(JSON.parse(JSON.stringify(model.asset))).toEqual(model.asset);
    expect(model.asset.nodes[1]!.mesh).toBe(cylinder!.mesh);
  });

  for (const seed of [7, 11, 17, 19, 23, 29, 31, 37]) {
    test(`graine ${seed} : publié, relu par l’importeur des salles, exporté pour Blender et relu à l’identique`, { timeout: 30_000 }, async () => {
      const model = chaos(seed, 120);
      const asset = model.asset;
      let compiled: Awaited<ReturnType<typeof compileAssetGlb>>;
      try {
        compiled = await compileAssetGlb(asset);
      } catch (error) {
        // A refusal is a message for the author (no visible face, …), never a JavaScript error.
        expect(String(error), `graine ${seed} : refus de publier`).not.toMatch(CRASH);
        return;
      }
      const analysed = await analyseModel(buffer(compiled.bytes), 'chaos.glb');
      try {
        expect(analysed.report.errors, `graine ${seed} : importeur`).toEqual([]);
        expect(analysed.report.triangles).toBe(compiled.triangles);
        const manifest = modelManifestSchema.parse(analysed.manifest);
        // A part moved by a clip (document v5) leaves the parts: its clip drives it.
        const clipped = new Set(asset.config.clips.flatMap(clip => clip.parts));
        expect(manifest.parts.map(part => part.id)).toEqual(asset.config.parts.filter(part => !clipped.has(part.id)).map(part => part.id));
        expect(manifest.clips.map(clip => clip.id)).toEqual(asset.config.clips.map(clip => clip.id));
        expect(analysed.match.brokenClips, `graine ${seed} : clips joués`).toEqual([]);
        // Durations as the GLB stores times (32-bit floats).
        asset.config.clips.forEach((clip, k) => expect(analysed.animations[k]!.duration).toBeCloseTo(clip.keys[clip.keys.length - 1]!.at, 5));
        // Collision boxes: not drawn, carried by the manifest (fractions of the visible box), refused nowhere.
        expect(manifest.colliders, `graine ${seed} : boîtes de collision`).toEqual(compiled.manifest.colliders);
        for (const box of manifest.colliders) expect(box.min.every((value, k) => value >= 0 && value < box.max[k]! && box.max[k]! <= 1)).toBe(true);
      } finally {
        analysed.dispose();
      }
      expect(embeddedAsset(compiled.bytes)).toEqual(asset);
      const back = await editableFromGlb(buffer(await blenderAssetGlb(asset)), 'chaos', 'ast-00000000000000c1', '2026-12-06T00:00:00.000Z');
      expect(back.exact).toBe(true);
      expect(back.asset).toEqual(asset);
    });
  }
});
