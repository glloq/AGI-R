import { History } from '../../core/history';
import {
  ASSET_CLIP_KEYS, ASSET_CLIP_LIMIT, ASSET_PART_LIMIT, assetFamilies, budgetAdvice, checkMeshAsset, keepClipParts, meshOf, migrateMeshAsset, newMeshAsset, summarize, subtree, worldMatrix, type AssetClip, type AssetSkinClip, type AssetMaterial, type AssetNode, type AssetPart, type AssetResolver, type MeshAsset,
  withoutNegativeZero,
} from '../../content/mesh-asset';
import { clipDuration, clipShares, modelledShare, partOfNode, pivotPoint, type PivotPreset } from '../../content/mesh-asset-parts';
import {
  addMaterial, addMeshNode, applyTransform, arrayCircular, arrayLinear, dropToGround, duplicateNodes, editMesh, groupNodes, makeIndependent, materialUses,
  attachTo, booleanNodes, mergeNodes, mirrorNode, nodesBounds, originToBase, removeMaterial, removeNodes, reparent, rotateNodes, scaleNodes, separateFaces, setProtected, shareMaterials,
  colliderAround, setColliders, setPivot, toNodeSpace, ungroup, updateMaterial, updateNode, worldAxesOf, withoutSkin,
} from '../../content/mesh-asset-edit';
import { manifestColliders } from '../../content/mesh-asset-colliders';
import { MODEL_LIMITS, type ModelRole } from '../../content/model-manifest';
import { DEFAULT_DENSITY, panelMesh } from '../../content/mesh-asset-pictures';
import { invert, transformPoint } from '../../geometry/matrix';
import { copyFaces, copyNodes, pasteClip, type MeshClip } from '../../content/mesh-clipboard';
import { bounds, edgeEnds, edgeFaces, edgeKey, faceCenter, faceIndex, shownMesh, vertex as vertexOf, verticesOf, type EditableMesh, type MeshFace, type Vec3 } from '../../geometry/mesh';
import { bevelEdges, bevelVertices } from '../../geometry/bevel';
import {
  allEdges, connectVertices, dissolveEdges, edgeLoop, edgeRing, edgesOfFaces, edgesOfVertices, facesOfEdges, growSelection, invertSelection, knifeCut, loopCut, loopCuts, loopCutShares, LOOP_CUT_MOST, mirroredLoopCuts, slideEdges, splitEdges, verticesOfEdges, type CutPlane, type LoopCutImage,
} from '../../geometry/edges';
import {
  colorDistance, colorRegion, connectedFaces, GeometryError, deleteFaces, duplicateFaces, deleteVertices, extrudeFaces, facesOfColor, facesOfMaterial, fillHoles, flattenVertices, flipFaces, insetFaces, mergeByDistance,
  mirror, mirrorFollow, mirrorImages, moveAlongNormals, reflect, type MirrorAxis, symmetrize, paintFaces, paintVertices, removeDegenerate, removeIsolated, replaceColor, rotateVertices, scaleVertices, setMaterial, setSmooth, snapColors, translateVertices, unifyWinding,
} from '../../geometry/operations';
import { buildPrimitive, primitives, type PrimitiveId } from '../../geometry/primitives';
import { addToPalette, allowedColors, colorName, fixPalette, levelPalette, removeFromPalette, signalOf, type LevelPalette, type PaletteEdit } from '../../content/mesh-palette';
import { decimate } from '../../geometry/decimate';
import { diagnose } from '../../geometry/diagnostics';
import type { BooleanOperation } from '../../geometry/boolean';
import { facesWithoutUv, projectBox, projectCylinder, projectPlanar } from '../../geometry/uv';
import { changeSeams, fillPieces, mapUv, openEdges, packPieces, piecesWith, seamsOf, turnPieces, unwrapFaces, uvPieces, uvStretch } from '../../geometry/unwrap';

/**
 * The state of the Meshs atelier (docs/53 § 6–9) without DOM nor WebGL: the asset being edited,
 * its undo history, the selection, the mode, and every command the toolbox, the inspector and the
 * shortcuts call. A command takes the current document, returns a new one through the pure
 * commands of `content/mesh-asset-edit` and `geometry/operations`, and is recorded in the history
 * (one step, or merged with the previous one when it carries the same key: a drag, a slider).
 * Errors are messages for the author; the document is unchanged.
 */
export const meshModes = [
  { id: 'assemble', label: 'Assemblage', key: '1', hint: 'Ajouter, placer, grouper, dupliquer, fusionner des éléments' },
  { id: 'model', label: 'Modélisation', key: '2', hint: 'Faces et sommets : extruder, inset, supprimer, miroir, souder' },
  // UVs are an option of Apparence, folded (greg, 2026-12-22): `uvOpen` below, docs/181.
  { id: 'paint', label: 'Apparence', key: '3', hint: 'Couleurs par face ou par sommet, zones (finition, lumineuse), rendu en jeu' },
  { id: 'optimize', label: 'Optimisation', key: '4', hint: 'Diagnostic, budget, nettoyage, matériaux partagés, faces protégées' },
  // The id stays « configure » (documents, tests, other lots): the work is making parts move.
  { id: 'configure', label: 'Mouvement', key: '5', hint: 'Pièces mobiles, pivots, liaisons, clips : ce qui tourne ou coulisse, essayé dans la vue' },
  // The id stays « game »; its boxes first, then the role, solidity and publication (greg, 2026-12-22).
  { id: 'game', label: 'Collisions', key: '6', hint: 'Boîtes que le robot heurte ; rôle en jeu, solidité et publication dans l’inspecteur' },
] as const;
export type MeshMode = typeof meshModes[number]['id'];
/** What a click chooses in Modélisation and Peinture: points, edges (vertex pairs) or faces. */
export type ElementMode = 'vertex' | 'edge' | 'face';

export interface MeshSelection {
  /** Selected nodes, in the order picked; `active` is the last one (the inspector's). */
  readonly nodes: readonly string[];
  readonly active?: string;
  /** Faces and vertices of the active mesh node (Modélisation, Peinture, UV). */
  readonly faces: readonly number[];
  readonly vertices: readonly number[];
  /** Edges of the active mesh (`edgeKey` of their two vertices), in the order picked. */
  readonly edges?: readonly number[];
}

const EMPTY: MeshSelection = { nodes: [], faces: [], vertices: [] };
/** Copier / coller: one clipboard for every tab of the atelier (and every model of the page). */
export const meshClipboard: { clip?: MeshClip } = {};
const sub3 = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Undo memory: about 32 Mio of documents. Shared meshes are counted each time (a bound, not a
 * measure); a face costs about 150 bytes as a JS object (`npm run bench:meshs`: estimate 10.8 Mio
 * for 10.5 Mio of heap measured after 120 edits of a 512-face mesh).
 */
const HISTORY_BUDGET = 32 * 1024 * 1024;
/** The keys of one pointer gesture (numbered by each): a handle held still a second, or a slow PC, does not cut its undo step. */
const POINTER_GESTURE = /^(drag|gizmo|uv-map|duplicate|paste)-\d+$/;
const sizeOf = (asset: MeshAsset) => asset.nodes.reduce((total, node) => total + (node.mesh ? node.mesh.positions.length * 8 + node.mesh.faces.length * 150 : 96), 512);

/** Undo steps and estimated bytes an inactive tab keeps (docs/59 § 3). */
export const PARKED_STEPS = 20;
export const PARKED_BUDGET = 4 * 1024 * 1024;

/** An asset set aside in an inactive tab (`MeshEditorModel.park`). */
export interface ParkedAsset {
  readonly history: History<MeshAsset>;
  readonly saved: MeshAsset | undefined;
  readonly selection: MeshSelection;
  readonly mode: MeshMode;
  readonly element: ElementMode;
  readonly hidden: ReadonlyMap<string, ReadonlySet<number>>;
}

/** The label, unsaved state and estimated memory of a parked asset. */
export function parkedInfo(parked: ParkedAsset) {
  return { asset: parked.history.document, dirty: parked.history.document !== parked.saved, bytes: parked.history.bytes };
}

export interface MeshEditorOptions {
  /** A fresh id for a new asset (random in the browser, fixed in tests). */
  newId(): string;
  now(): string;
  /** Other assets of « Mes créations », for references and cycle checks. */
  resolve?: AssetResolver;
  clock?: () => number;
}


/**
 * « Symétrie » for the knife (docs/53 § 7.3 quinquies): each cut again across the element's plane
 * `axis` = 0 (X by default), its plane and the part of it kept mirrored. Shared by the cut and its preview.
 */
export function mirroredCuts(cuts: readonly { plane: CutPlane; keep?: (point: Vec3) => boolean }[], axis: MirrorAxis = 0) {
  const flip = (p: Vec3): Vec3 => reflect(p, axis);
  return cuts.map(cut => ({ plane: { point: flip(cut.plane.point), normal: flip(cut.plane.normal) }, ...(cut.keep ? { keep: (p: Vec3) => cut.keep!(flip(p)) } : {}) }));
}

export class MeshEditorModel {
  private history: History<MeshAsset>;
  private listeners = new Set<(reason: string) => void>();
  private savedDocument: MeshAsset | undefined;
  selection: MeshSelection = EMPTY;
  mode: MeshMode = 'assemble';
  element: ElementMode = 'face';
  /** Paint colour and material of « Peinture ». */
  color = 0x6c7a83;
  material = 0;
  message = '';

  constructor(private readonly options: MeshEditorOptions, asset?: MeshAsset) {
    const initial = asset ?? newMeshAsset(options.newId(), 'Nouvel asset', options.now());
    this.history = new History(initial, { limit: 120, budget: HISTORY_BUDGET, sizeOf, gesture: key => POINTER_GESTURE.test(key), ...(options.clock ? { now: options.clock } : {}) });
    this.savedDocument = asset;
  }

  get asset() { return this.history.document; }
  get canUndo() { return this.history.canUndo; }
  get canRedo() { return this.history.canRedo; }
  get undoLabel() { return this.history.undoLabel; }
  get redoLabel() { return this.history.redoLabel; }
  /** Changed since it was last saved (or never saved). */
  get dirty() { return this.history.document !== this.savedDocument; }
  get historyBytes() { return this.history.bytes; }
  get resolve() { return this.options.resolve; }

  on(listener: (reason: string) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(reason: string) {
    for (const listener of this.listeners) listener(reason);
  }

  report(message: string) {
    this.message = message;
    this.emit('message');
  }

  /** Loads another document (new history: the previous one belonged to the other asset). */
  open(asset: MeshAsset, saved = true) {
    const valid = migrateMeshAsset(asset);
    this.history.reset(valid);
    this.savedDocument = saved ? valid : undefined;
    this.selection = EMPTY;
    this.emit('document');
  }

  /**
   * Sets the asset being edited aside (an inactive tab, docs/59 § 3): its history, its saved state,
   * its selection, mode and hidden faces, taken out of the model. The history keeps at most
   * `steps` undo steps within `budget` bytes: only the active tab keeps the full one.
   */
  park(steps = PARKED_STEPS, budget = PARKED_BUDGET): ParkedAsset {
    this.history.seal();
    this.history.compact(steps, budget);
    this.preview.clear();
    this.clipShown = undefined;
    return { history: this.history, saved: this.savedDocument, selection: this.selection, mode: this.mode, element: this.element, hidden: new Map(this.hidden) };
  }

  /** Takes back an asset set aside by `park`, as it was. */
  resume(parked: ParkedAsset) {
    this.history = parked.history;
    this.savedDocument = parked.saved;
    this.selection = this.prune(parked.selection);
    this.hidden = new Map(parked.hidden);
    const mode = this.mode !== parked.mode;
    this.mode = parked.mode;
    this.uvOpen = false;
    this.element = parked.mode !== 'model' && parked.element === 'edge' ? 'face' : parked.element;
    this.emit('document');
    if (mode) this.emit('mode');
  }

  /**
   * Starts a fresh history for another asset (a new tab): the one of the asset open until now
   * belongs to its tab (`park` first).
   */
  detach() {
    this.history = new History(this.history.document, { limit: 120, budget: HISTORY_BUDGET, sizeOf, gesture: key => POINTER_GESTURE.test(key), ...(this.options.clock ? { now: this.options.clock } : {}) });
    this.hidden = new Map();
  }

  create(label = 'Nouvel asset') {
    this.open(newMeshAsset(this.options.newId(), label, this.options.now()), false);
  }

  /**
   * The document as it was saved (its new revision number): it replaces the current state without
   * an undo step, the selection and the history stay.
   */
  markSaved(asset: MeshAsset) {
    this.history.amend(asset);
    this.savedDocument = asset;
    this.emit('saved');
  }

  /**
   * Runs a command. `key` merges consecutive changes of one gesture into one undo step.
   * Returns false (and reports why) when the command was refused.
   */
  apply(label: string, change: (asset: MeshAsset) => MeshAsset | { asset: MeshAsset; select?: MeshSelection; message?: string }, key?: string): boolean {
    try {
      const result = change(this.asset);
      const next = 'format' in result ? result : result.asset;
      const select = 'format' in result ? undefined : result.select;
      if (next === this.asset && !select) return true;
      if (next !== this.asset) this.history.commit({ ...withoutNegativeZero(next), updatedAt: this.options.now() }, label, key);
      this.selection = this.prune(select ?? this.selection);
      this.message = ('format' in result ? undefined : result.message) ?? label;
      this.emit('change');
      return true;
    } catch (error) {
      this.report(error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  /** Ends a merged gesture (pointer up, slider released). */
  seal() { this.history.seal(); }

  undo() {
    if (!this.history.canUndo) return;
    const label = this.history.undoLabel;
    this.history.undo();
    this.selection = this.prune(this.selection);
    this.message = `Annulé : ${label}`;
    this.emit('change');
  }

  redo() {
    if (!this.history.canRedo) return;
    this.history.redo();
    this.selection = this.prune(this.selection);
    this.message = `Rétabli : ${this.history.undoLabel}`;
    this.emit('change');
  }

  /** Drops selected ids that no longer exist (after undo, a removal, a topology change). */
  private prune(selection: MeshSelection): MeshSelection {
    const ids = new Set(this.asset.nodes.map(node => node.id));
    const nodes = selection.nodes.filter(id => ids.has(id));
    const active = selection.active && ids.has(selection.active) ? selection.active : nodes[nodes.length - 1];
    const mesh = active ? this.meshOf(active) : undefined;
    const faces = mesh ? (() => { const present = faceIndex(mesh); return selection.faces.filter(face => present.has(face)); })() : [];
    const count = mesh ? mesh.positions.length / 3 : 0;
    const vertices = mesh ? selection.vertices.filter(v => v < count && mesh.faces.some(face => face.verts.includes(v))) : [];
    const edges = mesh && selection.edges?.length ? (() => { const present = new Set(allEdges(mesh)); return selection.edges!.filter(key => present.has(key)); })() : [];
    return { nodes, ...(active ? { active } : {}), faces, vertices, ...(edges.length ? { edges } : {}) };
  }

  setMode(mode: MeshMode) {
    if (mode === this.mode) return;
    // The « Essayer » pose belongs to Mouvement: elsewhere the asset is shown at rest.
    this.preview.clear();
    this.clipShown = undefined;
    this.uvOpen = false;
    // Edges are a modelling choice: elsewhere the chosen edges become the faces they close.
    if (mode !== 'model' && this.element === 'edge') this.setElement('face');
    this.mode = mode;
    this.emit('mode');
  }

  setElement(element: ElementMode) {
    if (element === this.element) return;
    // The choice carries over: faces → their edges or vertices; edges → their vertices or the faces
    // they close; vertices → the edges and faces they fully cover.
    const mesh = this.activeMesh;
    if (mesh) {
      const { faces, vertices } = this.selection;
      const edges = this.selection.edges ?? [];
      const from = this.element;
      const next: { faces: number[]; vertices: number[]; edges: number[] } = { faces: [], vertices: [], edges: [] };
      if (element === 'vertex') next.vertices = from === 'face' ? verticesOf(mesh, faces) : verticesOfEdges(edges);
      else if (element === 'edge') next.edges = from === 'face' ? edgesOfFaces(mesh, faces) : edgesOfVertices(mesh, vertices);
      else {
        const chosen = new Set(from === 'edge' ? verticesOfEdges(edges) : vertices);
        next.faces = from === 'edge' ? facesOfEdges(mesh, edges) : mesh.faces.filter(face => face.verts.every(v => chosen.has(v))).map(face => face.id);
      }
      this.selection = this.withElements(next);
    }
    this.element = element;
    this.emit('selection');
  }

  // ——— Selection ———

  node(id: string | undefined): AssetNode | undefined {
    return id ? this.asset.nodes.find(node => node.id === id) : undefined;
  }

  get active() { return this.node(this.selection.active); }

  meshOf(id: string) {
    const node = this.node(id);
    return node ? meshOf(this.asset, node) : undefined;
  }

  get activeMesh(): EditableMesh | undefined {
    return this.selection.active ? this.meshOf(this.selection.active) : undefined;
  }

  select(nodes: readonly string[], add = false) {
    const list = add ? [...this.selection.nodes.filter(id => !nodes.includes(id)), ...nodes] : [...nodes];
    // Toggling: Ctrl/Maj on an already selected node removes it.
    const toggled = add && nodes.length === 1 && this.selection.nodes.includes(nodes[0]!) ? this.selection.nodes.filter(id => id !== nodes[0]) : list;
    const active = toggled[toggled.length - 1];
    const keep = active === this.selection.active;
    this.selection = { nodes: toggled, ...(active ? { active } : {}), faces: keep ? this.selection.faces : [], vertices: keep ? this.selection.vertices : [], ...(keep && this.selection.edges?.length ? { edges: this.selection.edges } : {}) };
    this.emit('selection');
  }

  /** The selection with these elements of the active mesh (empty `edges` left out). */
  private withElements(elements: { faces?: readonly number[]; vertices?: readonly number[]; edges?: readonly number[] }): MeshSelection {
    const rest: MeshSelection = { nodes: this.selection.nodes, ...(this.selection.active ? { active: this.selection.active } : {}), faces: [], vertices: [] };
    const edges = elements.edges ?? [];
    return { ...rest, faces: [...(elements.faces ?? [])], vertices: [...(elements.vertices ?? [])], ...(edges.length ? { edges: [...edges] } : {}) };
  }

  /** The chosen edges of the active mesh. */
  get edges(): readonly number[] { return this.selection.edges ?? []; }

  selectElements(node: string, faces: readonly number[], vertices: readonly number[], add = false, edges: readonly number[] = []) {
    const same = add && this.selection.active === node;
    const toggle = (current: readonly number[], next: readonly number[]) => {
      if (!same) return [...next];
      const set = new Set(current);
      for (const item of next) if (set.has(item) && next.length === 1) set.delete(item); else set.add(item);
      return [...set];
    };
    const nodes = this.selection.nodes.includes(node) ? this.selection.nodes : [...(add ? this.selection.nodes : []), node];
    const chosenEdges = toggle(this.selection.edges ?? [], edges);
    this.selection = { nodes, active: node, faces: toggle(this.selection.faces, faces), vertices: toggle(this.selection.vertices, vertices), ...(chosenEdges.length ? { edges: chosenEdges } : {}) };
    this.emit('selection');
  }

  // ——— Faces cachées (vue seulement, docs/53 § 5.4 bis) ———

  private hidden = new Map<string, ReadonlySet<number>>();

  /** Faces hidden in the view, per element: never in the asset, never undone, gone on reload. */
  get hiddenFaces(): ReadonlyMap<string, ReadonlySet<number>> {
    return this.hidden;
  }

  /** Hidden faces of an element that it still has. */
  hiddenCount(id = this.selection.active) {
    const hidden = id ? this.hidden.get(id) : undefined;
    const mesh = id ? this.meshOf(id) : undefined;
    return hidden && mesh ? mesh.faces.filter(face => hidden.has(face.id)).length : 0;
  }

  /** The active mesh as the view shows it: what « Tout », « Inverser », « Lié »… choose among. */
  private get shownActive() {
    const mesh = this.activeMesh;
    return mesh && this.selection.active ? shownMesh(mesh, this.hidden.get(this.selection.active)) : mesh;
  }

  /**
   * « Cacher » (Maj + H): the chosen faces of the active element leave the view — not drawn, not
   * picked, not chosen by « Tout » — to reach what they cover. Points or edges chosen: the faces
   * they close. The asset does not change.
   */
  hideFaces() {
    const id = this.selection.active;
    const mesh = this.activeMesh;
    if (this.mode === 'assemble' || this.mode === 'game' || !id || !mesh) {
      this.report('Cacher : choisissez des faces d’un élément (Modélisation, Peinture).');
      return false;
    }
    const corners = new Set(this.element === 'edge' ? verticesOfEdges(this.edges) : this.selection.vertices);
    const faces = this.element === 'face' ? this.selection.faces : mesh.faces.filter(face => face.verts.every(v => corners.has(v))).map(face => face.id);
    if (!faces.length) {
      this.report('Cacher : choisissez d’abord les faces à cacher (ou les points qui les ferment).');
      return false;
    }
    this.hidden.set(id, new Set([...(this.hidden.get(id) ?? []), ...faces]));
    this.selection = this.withElements({});
    this.report(`${faces.length} face(s) cachée(s) — la vue seulement ; Alt + H pour tout montrer (${this.hiddenCount(id)} cachée(s)).`);
    this.emit('selection');
    return true;
  }

  /** « Tout montrer » (Alt + H): the hidden faces of the active element (or of all) come back. */
  revealFaces(all = false) {
    const id = this.selection.active;
    const count = all ? [...this.hidden.keys()].reduce((sum, key) => sum + this.hiddenCount(key), 0) : this.hiddenCount(id);
    if (all) this.hidden.clear();
    else if (id) this.hidden.delete(id);
    this.report(count ? `${count} face(s) de nouveau montrée(s).` : 'Aucune face cachée.');
    this.emit('selection');
    return count > 0;
  }

  selectAll() {
    if (this.mode === 'assemble' || this.mode === 'game' || this.mode === 'configure' && !this.activeMesh) {
      this.select(this.asset.nodes.filter(node => !node.parent).map(node => node.id));
      return;
    }
    const mesh = this.shownActive;
    if (!mesh) return;
    const allFaces = mesh.faces.map(face => face.id);
    const everything = { face: allFaces, vertex: verticesOf(mesh, allFaces), edge: allEdges(mesh) }[this.element];
    const current = { face: this.selection.faces, vertex: this.selection.vertices, edge: this.edges }[this.element];
    // A second « Tout » clears.
    const chosen = current.length === everything.length ? [] : everything;
    this.selection = this.withElements({ [this.element === 'face' ? 'faces' : this.element === 'vertex' ? 'vertices' : 'edges']: chosen });
    this.emit('selection');
  }

  /** The chosen faces, edges or points of the element mode. */
  private chosenElements() {
    return { face: this.selection.faces, vertex: this.selection.vertices, edge: this.edges }[this.element];
  }

  private chooseElements(list: readonly number[]) {
    this.selection = this.withElements({ [this.element === 'face' ? 'faces' : this.element === 'vertex' ? 'vertices' : 'edges']: list });
    this.emit('selection');
  }

  /**
   * « Inverser » (Ctrl + I): what is not chosen — faces, edges or points of the active mesh, or the
   * asset's top elements in Assemblage.
   */
  invertSelection() {
    if (this.mode === 'assemble' || this.mode === 'game' || this.mode === 'configure' && !this.activeMesh) {
      const chosen = new Set(this.selection.nodes);
      this.select(this.asset.nodes.filter(node => !node.parent && !chosen.has(node.id)).map(node => node.id));
      return;
    }
    const mesh = this.shownActive;
    if (!mesh) return;
    this.chooseElements(invertSelection(mesh, this.element, this.chosenElements()));
  }

  /** « Agrandir » / « Réduire »: the choice grown or shrunk by one ring (points, edges or faces). */
  growSelection(grow = true) {
    const mesh = this.shownActive;
    if (!mesh || this.mode === 'assemble') return;
    const chosen = this.chosenElements();
    if (!chosen.length) {
      this.report('Choisissez d’abord quelques faces, arêtes ou points.');
      return;
    }
    this.chooseElements(growSelection(mesh, this.element, chosen, grow));
  }

  /** The connected part of the active mesh around the selected faces (L). */
  selectLinked() {
    const mesh = this.shownActive;
    if (!mesh) return;
    const touched = new Set(this.element === 'edge' ? verticesOfEdges(this.edges) : this.selection.vertices);
    const seed = this.element === 'face' ? this.selection.faces : mesh.faces.filter(face => face.verts.some(v => touched.has(v))).map(face => face.id);
    const faces = connectedFaces(mesh, seed);
    this.selection = this.withElements(this.element === 'face' ? { faces } : this.element === 'vertex' ? { vertices: verticesOf(mesh, faces) } : { edges: edgesOfFaces(mesh, faces) });
    this.emit('selection');
  }

  /** Faces of the active mesh with the same colour as `face` (pipette, select similar). */
  selectSameColor(face?: number) {
    const mesh = this.shownActive;
    const target = face ?? this.selection.faces[0];
    if (!mesh || target === undefined) return;
    const fallback = (item: { material: number }) => this.asset.materials[item.material]?.color ?? 0;
    const found = mesh.faces.find(item => item.id === target);
    if (!found) return;
    this.selection = { ...this.selection, faces: facesOfColor(mesh, found.color ?? fallback(found), fallback), vertices: [] };
    this.emit('selection');
  }

  selectMaterial(material: number) {
    const mesh = this.activeMesh;
    if (!mesh) return;
    this.selection = { ...this.selection, faces: facesOfMaterial(mesh, material), vertices: [] };
    this.emit('selection');
  }

  /** The vertices an operation acts on: chosen ones, those of the chosen edges, or of the chosen faces. */
  private targetVertices(mesh: EditableMesh) {
    if (this.element === 'vertex' && this.selection.vertices.length) return [...this.selection.vertices];
    if (this.element === 'edge' && this.edges.length) return verticesOfEdges(this.edges);
    return verticesOf(mesh, this.selection.faces);
  }

  /**
   * The edge loop (Alt + clic) or ring (Ctrl + Alt + clic) through the last chosen edge; `add`
   * keeps the edges already chosen.
   */
  selectLoop(kind: 'loop' | 'ring' = 'loop', edge = this.edges[this.edges.length - 1], add = false) {
    const mesh = this.activeMesh;
    if (!mesh || edge === undefined) {
      this.report('Choisissez d’abord une arête (mode Arête, clic près d’une arête).');
      return false;
    }
    const found = kind === 'loop' ? edgeLoop(mesh, edge) : edgeRing(mesh, edge);
    // The clicked edge last: it stays the active one.
    const ordered = [...found.filter(key => key !== edge), edge];
    this.selection = this.withElements({ edges: add ? [...new Set([...this.edges, ...ordered])] : ordered });
    if (this.element !== 'edge') this.element = 'edge';
    this.emit('selection');
    return true;
  }

  private needFaces() {
    if (!this.selection.active || !this.activeMesh) throw new Error('Choisissez d’abord un mesh (clic dans la vue ou dans l’arborescence).');
    if (!this.selection.faces.length) throw new Error('Choisissez des faces (mode Faces, clic ; Maj + clic pour ajouter).');
    return { id: this.selection.active, faces: this.selection.faces };
  }

  private needMesh() {
    if (!this.selection.active || !this.activeMesh) throw new Error('Choisissez d’abord un mesh (clic dans la vue ou dans l’arborescence).');
    return this.selection.active;
  }

  private needNodes(min = 1) {
    if (this.selection.nodes.length < min) throw new Error(min > 1 ? `Choisissez au moins ${min} éléments (Maj + clic).` : 'Choisissez d’abord un élément.');
    return this.selection.nodes;
  }

  // ——— Assemblage ———

  /** The current colour for a shape; a parametric furniture keeps the colours of its « Style ». */
  private shapePaint(id: PrimitiveId, color: number) {
    return primitives[id].family === 'furniture' ? {} : { color };
  }

  /** Adds a primitive resting on the ground at the centre (or `at`), selected. */
  addPrimitive(id: PrimitiveId, values: Readonly<Record<string, number>> = {}, at?: Vec3) {
    return this.addMesh(buildPrimitive(id, values, this.shapePaint(id, this.color)), primitives[id].label, at, `Ajouter ${primitives[id].label}`);
  }

  /**
   * The shape a shape window (docs/128) is setting: its mesh made again with these parameters, its
   * colour kept, its base kept on the same height. `key` merges the whole setting into one undo
   * step. Returns the new mesh (to know whether someone else changed it meanwhile).
   */
  reshape(node: string, id: PrimitiveId, values: Readonly<Record<string, number>>, key: string): EditableMesh | undefined {
    const current = this.asset.nodes.find(item => item.id === node);
    const before = current?.mesh;
    if (!current || !before) return undefined;
    const color = before.faces[0]?.color ?? this.color;
    const material = before.faces[0]?.material;
    const built = buildPrimitive(id, values, this.shapePaint(id, color));
    const mesh = material === undefined ? built : { ...built, faces: built.faces.map(face => ({ ...face, material })) };
    const lift = (item: EditableMesh) => -(bounds(item)?.min[1] ?? 0);
    const y = current.position[1] - lift(before) + lift(mesh);
    const done = this.apply(`Régler ${primitives[id].label}`, asset => {
      const next = editMesh(asset, node, () => mesh);
      return { asset: y === current.position[1] ? next : updateNode(next, node, { position: [current.position[0], y, current.position[2]] }), message: `${primitives[id].label} : réglages appliqués.` };
    }, key);
    return done ? this.asset.nodes.find(item => item.id === node)?.mesh : undefined;
  }

  addMesh(mesh: EditableMesh, label: string, at: Vec3 = [0, 0, 0], action = `Ajouter ${label}`) {
    const box = bounds(mesh);
    const lift = box ? -box.min[1] : 0;
    return this.apply(action, asset => {
      const made = addMeshNode(asset, mesh, label, { position: [at[0], at[1] + lift, at[2]] });
      return { asset: made.asset, select: { nodes: [made.id], active: made.id, faces: [], vertices: [] }, message: `« ${label} » ajouté.` };
    });
  }

  /**
   * A kit element as an editable copy: its body takes the current material, its indicator
   * (lamp, screen) an emissive material, added once if the asset has none.
   */
  /**
   * `game` (ASSETS-1, docs/116): what the kit object is in play (solid, role, collision boxes in
   * fractions of its box). Taken only when the object starts an empty asset: added to another
   * asset, it is a piece of it and En jeu stays the author's.
   */
  addKit(mesh: EditableMesh, label: string, indicator: boolean, game?: { solid: boolean; role: ModelRole; size: readonly number[]; colliders?: readonly { min: readonly number[]; max: readonly number[] }[] }) {
    const box = bounds(mesh);
    const lift = box ? -box.min[1] : 0;
    return this.apply(`Ajouter ${label}`, asset => {
      const alone = asset.nodes.length === 0;
      let next = asset;
      let light = next.materials.findIndex(material => material.emissive !== undefined);
      if (indicator && light < 0) {
        const made = addMaterial(next, { label: 'Voyant', color: 0x5ee07a, roughness: 0.3, metalness: 0, emissive: 0x5ee07a });
        next = made.asset;
        light = made.index;
      }
      const body = Math.min(this.material, next.materials.length - 1);
      const remapped = { ...mesh, faces: mesh.faces.map(face => ({ ...face, material: face.material === 1 && indicator ? light : body })) };
      const made = addMeshNode(next, remapped, label, { position: [0, lift, 0] });
      let result = made.asset;
      const notes: string[] = [];
      if (alone && game && box) {
        result = { ...result, config: { ...result.config, solid: game.solid, role: game.role } };
        // The boxes are fractions of the kit object's box, centred on the mesh origin (lifted to the floor).
        const span = [...game.size] as Vec3;
        const low: Vec3 = [-span[0] / 2, lift - span[1] / 2, -span[2] / 2];
        for (const collider of game.colliders ?? []) {
          const size = [0, 1, 2].map(k => Math.max(0.01, (collider.max[k]! - collider.min[k]!) * span[k]!)) as Vec3;
          const center = [0, 1, 2].map(k => Math.round((low[k]! + (collider.min[k]! + collider.max[k]!) / 2 * span[k]!) * 1e6) / 1e6) as Vec3;
          const count = result.nodes.filter(node => node.collider).length;
          const box3 = addMeshNode(result, buildPrimitive('box', { w: size[0], h: size[1], d: size[2] }), `Collision ${count + 1}`, { position: center });
          result = setColliders(box3.asset, [box3.id], true);
        }
        if (!game.solid) notes.push('non solide (le robot passe dessus ou dessous)');
        if (game.colliders?.length) notes.push(`${game.colliders.length} boîtes de collision du kit (le robot passe dessous)`);
        if (game.role !== 'decor') notes.push(`rôle « ${game.role} »`);
      }
      const extra = notes.length ? ` En jeu reprend le kit : ${notes.join(', ')}.` : '';
      return { asset: result, select: { nodes: [made.id], active: made.id, faces: [], vertices: [] }, message: `« ${label} » ajouté : une copie éditable, l’original du kit ne change pas.${extra}` };
    });
  }

  /** A reference to another asset of the library (updated with it, never copied). */
  addReference(source: MeshAsset) {
    return this.apply(`Référencer ${source.label}`, asset => {
      if (source.id === asset.id) throw new Error('Un asset ne peut pas se contenir lui-même.');
      const made = addMeshNode(asset, { positions: [], faces: [], nextFace: 0 }, source.label);
      const nodes = made.asset.nodes.map(node => {
        if (node.id !== made.id) return node;
        const { mesh: _mesh, ...rest } = node;
        void _mesh;
        return { ...rest, asset: { id: source.id, revision: source.revision } };
      });
      const next = { ...made.asset, nodes };
      return { asset: migrateMeshAsset(next), select: { nodes: [made.id], active: made.id, faces: [], vertices: [] }, message: `« ${source.label} » référencé (révision ${source.revision}).` };
    });
  }

  rename(id: string, label: string) {
    return this.apply('Renommer', asset => updateNode(asset, id, { label: label.trim().slice(0, 40) || 'Élément' }));
  }

  transform(id: string, patch: Partial<Pick<AssetNode, 'position' | 'rotation' | 'scale'>>, key?: string) {
    return this.apply('Transformer', asset => updateNode(asset, id, patch), key);
  }

  /**
   * Moves the selected nodes by the world vector `delta` (a drag merges its moves with `key`). A
   * child of a turned or scaled group moves in its parent's space so that it follows the pointer.
   */
  moveNodes(delta: Vec3, key?: string) {
    const ids = this.needNodesSafe();
    if (!ids) return false;
    return this.apply('Déplacer', asset => ids.reduce((next, id) => {
      const node = next.nodes.find(item => item.id === id)!;
      if (node.locked) return next;
      const along = node.parent ? toNodeSpace(next, node.parent, delta) : delta;
      return updateNode(next, id, { position: node.position.map((value, k) => Math.round((value + along[k]!) * 1e5) / 1e5) as Vec3 });
    }, asset), key);
  }

  // ——— Transform tools of the view (gizmo: move, turn, scale), in world space ———

  /**
   * What the transform tools act on: outside Assemblage, the chosen faces or vertices of the
   * active mesh; otherwise (or when none is chosen) the chosen elements.
   */
  transformTarget(): { kind: 'elements'; node: string; verts: number[] } | { kind: 'nodes'; ids: string[] } | undefined {
    const mesh = this.activeMesh;
    // Collisions: the boxes only, never the drawn pieces.
    if (this.mode === 'game' && !this.selection.nodes.every(id => this.node(id)?.collider)) return undefined;
    if (this.mode !== 'assemble' && this.mode !== 'game' && this.selection.active && mesh) {
      const verts = this.targetVertices(mesh);
      if (verts.length) return { kind: 'elements', node: this.selection.active, verts };
    }
    const chosen = new Set(this.selection.nodes);
    const ids = this.selection.nodes.filter(id => {
      let parent = this.node(id)?.parent;
      while (parent) { if (chosen.has(parent)) return false; parent = this.node(parent)?.parent; }
      return !this.node(id)?.locked;
    });
    return ids.length ? { kind: 'nodes', ids } : undefined;
  }

  /** World centre of the transform target: where the gizmo stands, the pivot of turns and scales. */
  transformCenter(): Vec3 | undefined {
    const target = this.transformTarget();
    if (!target) return undefined;
    if (target.kind === 'elements') return transformPoint(worldMatrix(this.asset, target.node), this.pivotOf(this.meshOf(target.node)!, target.verts));
    const box = nodesBounds(this.asset, target.ids);
    if (box) return box.min.map((value, k) => (value + box.max[k]!) / 2) as Vec3;
    const world = worldMatrix(this.asset, target.ids[0]!);
    return [world[12]!, world[13]!, world[14]!];
  }

  /** Moves the transform target by the world vector `delta` (gizmo arrows). */
  moveSelection(delta: Vec3, key?: string) {
    const target = this.transformTarget();
    if (!target) { this.report('Choisissez d’abord un élément, des faces ou des sommets.'); return false; }
    if (target.kind === 'nodes') return this.moveNodes(delta, key);
    return this.moveElements(toNodeSpace(this.asset, target.node, delta), key);
  }

  /** Turns the transform target by `degrees` about the world axis `axis` through `pivot` (gizmo rings). */
  rotateSelection(axis: 0 | 1 | 2, degrees: number, pivot = this.transformCenter(), key?: string) {
    const target = this.transformTarget();
    if (!target || !pivot) { this.report('Choisissez d’abord un élément, des faces ou des sommets.'); return false; }
    if (target.kind === 'nodes') return this.apply('Tourner', asset => rotateNodes(asset, target.ids, axis, degrees, pivot), key);
    const unit: Vec3 = [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
    const along = toNodeSpace(this.asset, target.node, unit);
    const length = Math.hypot(...along) || 1;
    const centre = transformPoint(invert(worldMatrix(this.asset, target.node)), pivot);
    return this.editShape('Tourner la sélection', mesh => rotateVertices(mesh, target.verts, along.map(value => value / length) as Vec3, (degrees * Math.PI) / 180, centre), key);
  }

  /** Scales the transform target by `factor` along the world axes about `pivot` (gizmo handles). */
  scaleSelection(factor: Vec3, pivot = this.transformCenter(), key?: string) {
    const target = this.transformTarget();
    if (!target || !pivot) { this.report('Choisissez d’abord un élément, des faces ou des sommets.'); return false; }
    if (factor.some(value => !(value > 0))) return false;
    if (target.kind === 'nodes') return this.apply('Mettre à l’échelle', asset => scaleNodes(asset, target.ids, factor, pivot), key);
    const axes = worldAxesOf(this.asset, target.node);
    const local = axes.map(world => factor[world]!) as Vec3;
    const centre = transformPoint(invert(worldMatrix(this.asset, target.node)), pivot);
    return this.editShape('Mettre à l’échelle la sélection', mesh => scaleVertices(mesh, target.verts, local, centre), key);
  }

  private needNodesSafe() {
    // A child moves with its parent: only the top-most of the selected nodes move.
    const chosen = new Set(this.selection.nodes);
    const ids = this.selection.nodes.filter(id => {
      let parent = this.node(id)?.parent;
      while (parent) { if (chosen.has(parent)) return false; parent = this.node(parent)?.parent; }
      return true;
    });
    if (!ids.length) { this.report('Choisissez d’abord un élément.'); return undefined; }
    return ids;
  }

  setVisible(id: string, hidden: boolean) {
    return this.apply(hidden ? 'Masquer' : 'Afficher', asset => updateNode(asset, id, { hidden: hidden ? true : undefined }));
  }

  setLocked(id: string, locked: boolean) {
    return this.apply(locked ? 'Verrouiller' : 'Déverrouiller', asset => updateNode(asset, id, { locked: locked ? true : undefined }));
  }

  remove() {
    const ids = this.needNodesSafe();
    if (!ids) return false;
    const label = ids.length > 1 ? `${ids.length} éléments` : `« ${this.node(ids[0])?.label} »`;
    return this.apply('Supprimer', asset => ({ asset: removeNodes(asset, ids), select: EMPTY, message: `${label} supprimé(s) — Ctrl+Z pour revenir.` }));
  }

  duplicate(linked = false) {
    const ids = this.needNodesSafe();
    if (!ids) return false;
    return this.apply(linked ? 'Dupliquer lié' : 'Dupliquer', asset => {
      const made = duplicateNodes(asset, ids, linked, [0.1, 0, 0.1]);
      return { asset: made.asset, select: { nodes: made.ids, active: made.ids[made.ids.length - 1]!, faces: [], vertices: [] },
        message: linked ? 'Copie liée : elle suit la géométrie de l’original (une modification la rend indépendante).' : 'Copie indépendante.' };
    });
  }

  independent() {
    const id = this.selection.active;
    if (!id) return this.report('Choisissez d’abord une copie liée.');
    return this.apply('Rendre indépendant', asset => makeIndependent(asset, id));
  }

  group() {
    return this.apply('Grouper', asset => {
      const ids = this.needNodes(1);
      const made = groupNodes(asset, ids);
      return { asset: made.asset, select: { nodes: [made.id], active: made.id, faces: [], vertices: [] } };
    });
  }

  ungroup() {
    return this.apply('Dégrouper', asset => {
      const id = this.selection.active;
      const node = this.node(id);
      if (!id || node?.kind !== 'group') throw new Error('Choisissez un groupe.');
      const children = asset.nodes.filter(item => item.parent === id).map(item => item.id);
      return { asset: ungroup(asset, id), select: { nodes: children, ...(children.length ? { active: children[children.length - 1]! } : {}), faces: [], vertices: [] } };
    });
  }

  parent(id: string, parent: string | undefined) {
    return this.apply('Changer de parent', asset => {
      if (parent && subtree(asset, id).includes(parent)) throw new Error('Un élément ne peut pas devenir l’enfant de son propre descendant.');
      if (parent && this.node(parent)?.kind !== 'group') throw new Error('Seul un groupe peut contenir des éléments.');
      return reparent(asset, id, parent, true);
    });
  }

  /**
   * Attaches an element to another (undefined: the fixed body), keeping where it is: it follows
   * every move of the other (lot AR-6). Any element can carry one: a mesh gets a joint around it.
   */
  attach(id: string | undefined, target: string | undefined) {
    const node = this.node(id);
    if (!node) return this.report('Choisissez d’abord l’élément à accrocher.');
    const other = target === undefined ? undefined : this.node(target);
    return this.apply('Accrocher', asset => {
      const made = attachTo(asset, node.id, target);
      return { asset: made.asset, message: other ? `« ${node.label} » suit maintenant « ${other.label} » dans ses mouvements.` : `« ${node.label} » est fixé au corps de l’asset.` };
    });
  }

  /**
   * In Mouvement, what a click in the view chooses (lot AR-6): the joint the element moves with
   * (its moving part's element, the arm for a bolt on the arm), else the element itself.
   */
  jointOf(id: string) {
    return partOfNode(this.asset, id)?.node ?? id;
  }

  /** Puts the active element's pivot on a point of the asset (world), without moving it (« Pivot » tool, click). */
  pivotAt(point: Vec3) {
    const refusal = this.pivotRefusal();
    if (refusal) { this.report(refusal); return false; }
    const id = this.selection.active!;
    const at = point.map(value => Math.round(value * 1000) / 1000) as Vec3;
    return this.apply('Placer le pivot', asset => ({
      asset: setPivot(asset, id, transformPoint(invert(worldMatrix(asset, id)), at)),
      message: `Pivot placé en ${at.map(value => value.toFixed(3).replace('.', ',')).join(' · ')} : la pièce tourne autour de ce point.`,
    }));
  }

  merge() {
    return this.apply('Fusionner', asset => {
      const ids = this.needNodes(2);
      const made = mergeNodes(asset, ids);
      return { asset: made.asset, select: { nodes: [made.id], active: made.id, faces: [], vertices: [] }, message: `${ids.length} meshes fusionnés en un seul (les faces gardent couleurs et protections).` };
    });
  }

  /** « Garder l’outil »: a boolean leaves the second mesh in place (to cut again elsewhere). */
  keepBooleanTool = false;

  setKeepBooleanTool(on: boolean) {
    this.keepBooleanTool = on;
    this.emit('settings');
  }

  /**
   * Booleans (docs/53 § 7.3 septies): two meshes chosen; the active one becomes its union,
   * difference or intersection with the other (the tool), in one step of history.
   */
  boolean(operation: BooleanOperation) {
    const names: Record<BooleanOperation, string> = { union: 'Union', difference: 'Différence', intersection: 'Intersection' };
    return this.apply(names[operation], asset => {
      const ids = this.needNodes(2);
      if (ids.length !== 2) throw new Error('Un booléen se fait entre deux meshes exactement : l’actif (gardé) et l’outil.');
      const target = this.selection.active && ids.includes(this.selection.active) ? this.selection.active : ids[0]!;
      const tool = ids.find(id => id !== target)!;
      const toolLabel = this.node(tool)?.label ?? tool;
      const made = booleanNodes(asset, target, tool, operation, this.keepBooleanTool, mesh => diagnose(mesh).closed);
      const kept = this.keepBooleanTool ? `« ${toolLabel} » gardé` : `« ${toolLabel} » retiré`;
      return {
        asset: made.asset,
        select: { nodes: [made.id], active: made.id, faces: [], vertices: [] },
        message: `${names[operation]} : ${made.faces} face(s), dont ${made.fromTool} de l’outil et ${made.cut} coupée(s) ; ${kept}.`,
      };
    });
  }

  applyTransform() {
    return this.apply('Appliquer la transformation', asset => applyTransform(asset, this.needMesh()));
  }

  array(kind: 'linear' | 'circular', count: number, step: Vec3 = [0.5, 0, 0], linked = true) {
    return this.apply(kind === 'linear' ? 'Répétition linéaire' : 'Répétition circulaire', asset => {
      const id = this.needNodes(1)[this.selection.nodes.length - 1]!;
      const made = kind === 'linear' ? arrayLinear(asset, id, count, step, linked) : arrayCircular(asset, id, count, linked);
      return { asset: made.asset, select: { nodes: [id, ...made.ids], active: id, faces: [], vertices: [] }, message: `${made.ids.length} copie(s)${linked ? ' liées' : ''}.` };
    });
  }

  mirrorCopy(axis: 0 | 1 | 2, linked = true) {
    return this.apply('Copie miroir', asset => {
      const id = this.needNodes(1)[this.selection.nodes.length - 1]!;
      const made = mirrorNode(asset, id, axis, linked);
      return { asset: made.asset, select: { nodes: [made.id], active: made.id, faces: [], vertices: [] } };
    });
  }

  dropToGround() {
    const ids = this.needNodesSafe();
    if (!ids) return false;
    return this.apply('Poser au sol', asset => dropToGround(asset, ids));
  }

  /** Aligns the selected nodes' boxes on the active one along an axis (min, centre or max). */
  align(axis: 0 | 1 | 2, side: 'min' | 'center' | 'max') {
    return this.apply('Aligner', asset => {
      const ids = this.needNodes(2);
      const reference = nodesBounds(asset, [this.selection.active!]);
      if (!reference) throw new Error('L’élément actif n’a pas de géométrie visible.');
      const value = (box: { min: number[]; max: number[] }) => (side === 'min' ? box.min[axis]! : side === 'max' ? box.max[axis]! : (box.min[axis]! + box.max[axis]!) / 2);
      let next = asset;
      for (const id of ids) {
        if (id === this.selection.active) continue;
        const box = nodesBounds(next, [id]);
        const node = next.nodes.find(item => item.id === id)!;
        if (!box || node.locked) continue;
        const position = [...node.position] as Vec3;
        position[axis] = Math.round((position[axis] + value(reference) - value(box)) * 1e5) / 1e5;
        next = updateNode(next, id, { position });
      }
      return next;
    });
  }

  originToBase() {
    return this.apply('Origine au centre de la base', asset => originToBase(asset));
  }

  // ——— Modélisation ———

  private editActive(label: string, edit: (mesh: EditableMesh) => EditableMesh, key?: string, select?: (mesh: EditableMesh) => Partial<MeshSelection>) {
    return this.apply(label, asset => {
      const id = this.needMesh();
      const linked = !!this.node(id)?.link;
      const next = editMesh(asset, id, edit);
      const mesh = meshOf(next, next.nodes.find(node => node.id === id)!)!;
      return { asset: next, select: { ...this.selection, ...(select ? select(mesh) : {}) }, ...(linked ? { message: `${label} — la copie liée est devenue indépendante.` } : {}) };
    }, key);
  }

  /** Modélisation: « Symétrie X » — a point moved also moves its image across the mesh's X = 0 (docs/53 § 7.2 bis). */
  modelMirror = false;
  /** Points moved by their image in the last edit (« Symétrie X »). */
  mirrorFollowed = 0;
  /**
   * Plane of « Symétrie » in Modélisation and Peinture: X = 0 (0, the default), Y = 0 (1) or Z = 0
   * (2), the element's own in Modélisation, the asset's in Peinture (docs/53 § 7.3 sexies).
   */
  mirrorAxis: MirrorAxis = 0;

  /** The letter of the symmetry plane's axis (X, Y or Z). */
  get mirrorName() {
    return 'XYZ'[this.mirrorAxis]!;
  }

  setModelMirror(on: boolean) {
    if (on === this.modelMirror) return;
    this.modelMirror = on;
    const n = this.mirrorName;
    this.report(on ? `Symétrie ${n} : déplacer, tourner, mettre à l’échelle, pousser, aplatir ou glisser des points déplace aussi leur image de l’autre côté du plan ${n} = 0 de l’élément.` : `Symétrie ${n} arrêtée.`);
    this.emit('settings');
  }

  /** Chooses the symmetry plane (X, Y or Z = 0) of Modélisation and Peinture. */
  setMirrorAxis(axis: MirrorAxis) {
    if (axis === this.mirrorAxis) return;
    this.mirrorAxis = axis;
    this.mirrorIndex = undefined;
    const n = this.mirrorName;
    this.report(`Symétrie : plan ${n} = 0${this.modelMirror || this.paintMirror ? '' : ' (la symétrie n’est pas en marche)'}.`);
    this.emit('settings');
    this.emit('palette');
  }

  /**
   * A change of positions only, followed by the mirror images when « Symétrie X » is on. A step
   * outside a drag (no key, not `quiet`) says how many points followed.
   */
  private editShape(label: string, edit: (mesh: EditableMesh) => EditableMesh, key?: string, quiet = !!key) {
    let followed = 0;
    const ok = this.editActive(label, mesh => {
      const next = edit(mesh);
      if (!this.modelMirror) return next;
      const result = mirrorFollow(mesh, next, 1e-4, this.mirrorAxis);
      followed = result.followed;
      return result.mesh;
    }, key);
    this.mirrorFollowed = ok ? followed : 0;
    const n = this.mirrorName;
    if (ok && this.modelMirror && !quiet) this.report(followed ? `${label} : ${followed} point(s) suivi(s) de l’autre côté (Symétrie ${n}).` : `${label} : aucun point à suivre de l’autre côté de ${n} = 0 (Symétrie ${n}).`);
    return ok;
  }

  /**
   * « Symétrie X » for the commands that change the topology (docs/53 § 7.3 bis bis): the chosen
   * faces, points or edges and, when it is on, their images across the mesh's X = 0. `side` is the
   * side of X the author chose (1, −1; 0: both, or on the plane), `added` the images not chosen.
   */
  private withImages(chosen: { faces?: readonly number[]; vertices?: readonly number[]; edges?: readonly number[] }, always = false) {
    const faces = [...chosen.faces ?? []];
    const vertices = [...chosen.vertices ?? []];
    const edges = [...chosen.edges ?? []];
    const mesh = this.activeMesh;
    if ((!this.modelMirror && !always) || !mesh) return { faces, vertices, edges, side: 0, added: 0 };
    const axis = this.mirrorAxis;
    const images = mirrorImages(mesh, chosen, 1e-4, axis);
    let added = 0;
    const join = (list: number[], more: readonly number[]) => {
      const set = new Set(list);
      for (const id of more) if (!set.has(id)) { set.add(id); list.push(id); added++; }
    };
    // The side: the mean coordinate, across the plane, of the chosen points.
    const xs = [
      ...mesh.faces.filter(face => faces.includes(face.id)).flatMap(face => face.verts),
      ...vertices,
      ...edges.flatMap(key => edgeEnds(key)),
    ].map(v => mesh.positions[v * 3 + axis]!);
    const mean = xs.length ? xs.reduce((sum, x) => sum + x, 0) / xs.length : 0;
    join(faces, images.faces);
    join(vertices, images.vertices);
    join(edges, images.edges);
    return { faces, vertices, edges, side: Math.abs(mean) <= 1e-4 ? 0 : Math.sign(mean), added };
  }

  /** The part of a new choice on the author's side of the symmetry plane (`side` 0: all of it). */
  private sideOf(mesh: EditableMesh, chosen: Partial<MeshSelection>, side: number): Partial<MeshSelection> {
    if (!side) return chosen;
    const axis = this.mirrorAxis;
    const keep = (x: number) => x * side >= -1e-4;
    const x = (v: number) => mesh.positions[v * 3 + axis]!;
    return {
      ...chosen,
      ...(chosen.faces ? { faces: chosen.faces.filter(id => { const face = mesh.faces.find(item => item.id === id); return !face || keep(faceCenter(mesh, face)[axis]); }) } : {}),
      ...(chosen.vertices ? { vertices: chosen.vertices.filter(v => keep(x(v))) } : {}),
      ...(chosen.edges ? { edges: chosen.edges.filter(key => { const [a, b] = edgeEnds(key); return keep((x(a) + x(b)) / 2); }) } : {}),
    };
  }

  /** Says, after a command (its message just written), that the images were part of it. */
  private noteImages(added: number) {
    const n = this.mirrorName;
    if (added) this.report(`${(this.message ?? '').replace(/\.$/, '')} — image comprise de l’autre côté de ${n} = 0 (Symétrie ${n} : ${added} de plus).`);
  }

  extrude(distance: number) {
    const { faces: chosen } = this.needFacesSafe() ?? {};
    if (!chosen) return false;
    const { faces, added } = this.withImages({ faces: chosen });
    const ok = this.editActive('Extruder', mesh => extrudeFaces(mesh, faces, distance));
    if (ok) this.noteImages(added);
    return ok;
  }

  inset(amount: number) {
    const { faces: chosen } = this.needFacesSafe() ?? {};
    if (!chosen) return false;
    const { faces, added } = this.withImages({ faces: chosen });
    const ok = this.editActive('Inset', mesh => insetFaces(mesh, faces, amount));
    if (ok) this.noteImages(added);
    return ok;
  }

  pushPull(distance: number, key?: string) {
    const { faces } = this.needFacesSafe() ?? {};
    if (!faces) return false;
    return this.editShape('Pousser / tirer', mesh => moveAlongNormals(mesh, faces, distance), key);
  }

  private needFacesSafe() {
    try {
      return this.needFaces();
    } catch (error) {
      this.report((error as Error).message);
      return undefined;
    }
  }

  /** Moves the chosen vertices (or the chosen faces' vertices) in the node's space. */
  moveElements(delta: Vec3, key?: string) {
    return this.editShape('Déplacer la sélection', mesh => {
      const verts = this.targetVertices(mesh);
      if (!verts.length) throw new Error('Choisissez des faces ou des sommets.');
      return translateVertices(mesh, verts, delta);
    }, key);
  }

  scaleElements(factor: Vec3, key?: string) {
    return this.editShape('Mettre à l’échelle la sélection', mesh => {
      const verts = this.targetVertices(mesh);
      if (!verts.length) throw new Error('Choisissez des faces ou des sommets.');
      return scaleVertices(mesh, verts, factor, this.pivotOf(mesh, verts));
    }, key);
  }

  rotateElements(axis: 0 | 1 | 2, degrees: number, key?: string) {
    return this.editShape('Tourner la sélection', mesh => {
      const verts = this.targetVertices(mesh);
      if (!verts.length) throw new Error('Choisissez des faces ou des sommets.');
      const direction: Vec3 = [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
      return rotateVertices(mesh, verts, direction, (degrees * Math.PI) / 180, this.pivotOf(mesh, verts));
    }, key);
  }

  flatten(axis: 0 | 1 | 2) {
    return this.editShape('Aplatir', mesh => {
      const verts = this.targetVertices(mesh);
      if (verts.length < 2) throw new Error('Choisissez au moins deux sommets (ou une face).');
      return flattenVertices(mesh, verts, axis);
    });
  }

  /** Centre of the selection (vertices' box centre), in the node's space. */
  pivotOf(mesh: EditableMesh, verts = this.targetVertices(mesh)): Vec3 {
    if (!verts.length) return [0, 0, 0];
    const min: Vec3 = [Infinity, Infinity, Infinity];
    const max: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (const v of verts) for (let k = 0; k < 3; k++) {
      const value = mesh.positions[v * 3 + k]!;
      min[k] = Math.min(min[k]!, value);
      max[k] = Math.max(max[k]!, value);
    }
    return [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  }

  deleteElements() {
    if (this.element === 'edge' && this.edges.length) {
      // As in the usual modellers: an edge goes with the faces on both sides.
      const { edges, added } = this.withImages({ edges: this.edges });
      const keys = new Set(edges);
      const ok = this.editActive('Supprimer des arêtes', mesh => {
        const faces = mesh.faces.filter(face => face.verts.some((v, i) => keys.has(edgeKey(v, face.verts[(i + 1) % face.verts.length]!)))).map(face => face.id);
        return deleteFaces(mesh, faces);
      }, undefined, () => ({ faces: [], vertices: [], edges: [] }));
      if (ok) this.noteImages(added);
      return ok;
    }
    if (this.element === 'vertex' && this.selection.vertices.length) {
      const { vertices: verts, added } = this.withImages({ vertices: this.selection.vertices });
      const ok = this.editActive('Supprimer des sommets', mesh => deleteVertices(mesh, verts), undefined, () => ({ vertices: [], faces: [] }));
      if (ok) this.noteImages(added);
      return ok;
    }
    const { faces: chosen } = this.needFacesSafe() ?? {};
    if (!chosen) return false;
    const { faces, added } = this.withImages({ faces: chosen });
    const ok = this.editActive('Supprimer des faces', mesh => deleteFaces(mesh, faces), undefined, () => ({ faces: [], vertices: [] }));
    if (ok) this.noteImages(added);
    return ok;
  }

  private needEdges() {
    if (!this.selection.active || !this.activeMesh) {
      this.report('Choisissez d’abord un mesh (clic dans la vue ou dans l’arborescence).');
      return undefined;
    }
    if (!this.edges.length) {
      this.report('Choisissez des arêtes (mode Arête : clic près d’une arête, Alt + clic pour une boucle).');
      return undefined;
    }
    return [...this.edges];
  }

  /** Cuts each chosen edge in `cuts + 1` equal parts; the parts are chosen. */
  subdivideEdges(cuts = 1) {
    const chosen = this.needEdges();
    if (!chosen) return false;
    const { edges: keys, side, added } = this.withImages({ edges: chosen });
    const parts = Math.max(1, Math.min(16, Math.round(cuts)));
    let made: number[] = [];
    const label = parts > 1 ? `Subdiviser les arêtes (${parts + 1} parts)` : 'Subdiviser les arêtes';
    const ok = this.editActive(label, mesh => {
      let current = mesh;
      // What is left of each edge, from the part already cut to its far end.
      let rest = keys.map(key => edgeEnds(key));
      // Each pass cuts 1/(n+1) of the edge off the near end: at 1/(n+1), then 1/n of what is left, …
      for (let pass = 0; pass < parts; pass++) {
        const t = 1 / (parts + 1 - pass);
        let next = current;
        const following: [number, number][] = [];
        for (const [from, to] of rest) {
          // `splitEdges` measures `t` from the smaller index.
          const split = splitEdges(next, [edgeKey(from, to)], from < to ? t : 1 - t);
          next = split.mesh;
          const middle = split.vertices[0]!;
          made.push(edgeKey(from, middle));
          following.push([middle, to]);
        }
        current = next;
        rest = following;
      }
      made = [...made, ...rest.map(([from, to]) => edgeKey(from, to))];
      return current;
    }, undefined, mesh => this.sideOf(mesh, { edges: made, faces: [], vertices: [] }, side));
    if (ok) this.noteImages(added);
    return ok;
  }

  /**
   * Where « Coupe en boucle » places its loop on each edge of the ring (0.05 to 0.95; 0.5: the
   * middle), counted from the same side all along the ring.
   */
  loopCutAt = 0.5;
  /** The cut just made, while it is the document's last change: « Position » moves it. */
  private lastCut?: { start: number; selection: MeshSelection; after: MeshAsset; byElement: boolean };

  /** A new edge loop across the ring of quads through the last chosen edge (Ctrl + R). */
  loopCut() {
    const keys = this.needEdges();
    if (!keys) return false;
    return this.cutLoop(keys[keys.length - 1]!, this.selection);
  }

  /** How many loops « Coupe en boucle » makes at once, evenly spaced (1 to 16; one: at « Position »). */
  loopCutCount = 1;

  /**
   * Sets how many loops a cut makes. Right after a cut (nothing changed since), the cut is made
   * again with that many, one undo step. Returns whether a cut changed.
   */
  setLoopCutCount(count: number) {
    const next = Math.max(1, Math.min(LOOP_CUT_MOST, Math.round(Number.isFinite(count) ? count : 1)));
    const changed = next !== this.loopCutCount;
    this.loopCutCount = next;
    if (!changed) return false;
    if (this.recut()) return true;
    this.emit('settings');
    return false;
  }

  /**
   * How much of each ring edge several loops spread over (0.05 to 1; 1: evenly over the whole edge,
   * n + 1 equal parts), the group centred on « Position » (docs/53 § 7.3 quater).
   */
  loopCutSpread = 1;

  /** Sets the spread of several loops; right after a cut of several, it is made again (one undo step). */
  setLoopCutSpread(spread: number) {
    const next = Number.isFinite(spread) ? Math.min(1, Math.max(0.05, Math.round(spread * 100) / 100)) : 1;
    const changed = next !== this.loopCutSpread;
    this.loopCutSpread = next;
    if (!changed) return false;
    if (this.loopCutCount > 1 && this.recut()) return true;
    this.emit('settings');
    return false;
  }

  /** Where the loops of the next cut sit on each ring edge (shares from its first end). */
  get loopCutShares() { return loopCutShares(this.loopCutCount, this.loopCutSpread, this.loopCutAt); }

  /** The last cut made again with the current settings, in its own undo step. */
  private recut() {
    const last = this.lastCut;
    if (!last || last.after !== this.asset || !this.history.canUndo) return false;
    this.history.undo();
    this.selection = last.selection;
    if (this.cutLoop(last.start, last.selection, last.byElement)) return true;
    // Refused (it never should be): the cut made before comes back.
    this.history.redo();
    this.selection = this.prune(this.selection);
    this.emit('change');
    return false;
  }

  private cutLoop(start: number, selection: MeshSelection, byElement = false) {
    let edges: number[] = [];
    let image: LoopCutImage | undefined;
    const at = this.loopCutAt;
    const count = this.loopCutCount;
    const spread = this.loopCutSpread;
    const shares = this.loopCutShares;
    const mirrored = this.modelMirror;
    const ok = this.editActive('Coupe en boucle', mesh => {
      // « Symétrie X »: the cut and its image across X = 0 (docs/53 § 7.3 quinquies).
      const both = mirrored ? mirroredLoopCuts(mesh, start, count > 1 ? shares : [at], this.mirrorAxis) : undefined;
      const result = both ?? (count > 1 ? loopCuts(mesh, start, shares) : loopCut(mesh, start, at));
      if (!result.edges.length) throw new GeometryError('Coupe en boucle : aucun quad autour de cette arête (il faut des faces à quatre côtés).');
      edges = result.edges;
      image = both?.image;
      return result.mesh;
    }, undefined, mesh => {
      if (!byElement || this.element === 'edge') return { edges, faces: [], vertices: [] };
      if (this.element === 'vertex') return { vertices: verticesOfEdges(edges), faces: [], edges: [] };
      const loop = new Set(edges);
      return { faces: mesh.faces.filter(face => face.verts.some((v, k) => loop.has(edgeKey(v, face.verts[(k + 1) % face.verts.length]!)))).map(face => face.id), vertices: [], edges: [] };
    });
    if (ok) {
      this.lastCut = { start, selection, after: this.asset, byElement };
      const n = this.mirrorName;
      const side = image === 'ring' || image === 'other-ring' ? ` Symétrie ${n} : la même coupe de l’autre côté de ${n} = 0.`
        : image === 'own' ? ` Symétrie ${n} : la coupe est sa propre image.`
          : image === 'none' ? ` Symétrie ${n} : pas d’image de cette arête de l’autre côté de ${n} = 0, coupe d’un seul côté.` : '';
      const cut = image === 'ring' || image === 'other-ring' ? edges.length / 2 : edges.length;
      this.report((count > 1
        ? `Coupe en boucle : ${count} boucles ${spread === 1 && at === 0.5 ? 'régulières' : `régulièrement espacées sur ${Math.round(spread * 100)} % de l’arête, centrées à ${Math.round(at * 100)} %`}, ${cut / count} quad(s) coupé(s) en ${count + 1}.`
        : `Coupe en boucle : ${cut} quad(s) coupé(s) en deux${at === 0.5 ? '' : `, à ${Math.round(at * 100)} %`}.`) + side);
    }
    return ok;
  }

  /**
   * Sets the loop cut's position. Right after a cut (nothing changed since), the cut moves there:
   * it is made again from the document before it, and stays one undo step. Returns whether a cut moved.
   */
  setLoopCutPosition(share: number) {
    const next = Number.isFinite(share) ? Math.min(0.95, Math.max(0.05, Math.round(share * 100) / 100)) : 0.5;
    const changed = next !== this.loopCutAt;
    this.loopCutAt = next;
    // Several loops: the position is the centre of the group.
    return changed ? this.recut() : false;
  }

  /**
   * « Coupe en boucle » from the view (docs/53 § 7.3 quater): a new loop across the ring of quads
   * through `edge` of the active mesh, at `share` of each edge of the ring (counted from the side of
   * `edgeEnds(edge)[0]`, 0.05 to 0.95). It becomes the setting « Position » shows, and « Position »
   * moves it right after, as after Ctrl + R. The new edges are chosen (their points in Point mode,
   * the faces they bound in Face mode).
   */
  loopCutThrough(edge: number, share: number) {
    const mesh = this.activeMesh;
    if (!this.selection.active || !mesh) {
      this.report('Choisissez d’abord un mesh (clic dans la vue ou dans l’arborescence), puis survolez une arête.');
      return false;
    }
    const [a, b] = edgeEnds(edge);
    if (!mesh.faces.some(face => face.verts.some((v, k) => edgeKey(v, face.verts[(k + 1) % face.verts.length]!) === edge)) || a === b) {
      this.report('Coupe en boucle : cette arête n’est pas dans le mesh choisi.');
      return false;
    }
    this.loopCutAt = Number.isFinite(share) ? Math.min(0.95, Math.max(0.05, Math.round(share * 100) / 100)) : 0.5;
    return this.cutLoop(edge, this.selection, true);
  }

  /** The slide being dragged (« Glisser »): the edges, and the documents before and after it. */
  private sliding?: { edges: number[]; before: MeshAsset; after: MeshAsset };

  /**
   * Slides the chosen edges along their neighbours by `amount` (−0.95 to 0.95, the sign picks the
   * side; docs/53 § 7.3 bis). While the slider moves, the slide is made again from the document it
   * started from: one undo step for the whole drag. `endSlide` ends the drag.
   */
  slideEdges(amount: number) {
    const last = this.sliding && this.sliding.after === this.asset ? this.sliding : undefined;
    const undone = !!last && last.after !== last.before && this.history.canUndo;
    if (undone) this.history.undo();
    const keys = last ? last.edges : this.needEdges();
    if (!keys) return false;
    const before = this.asset;
    let moved = 0;
    const ok = this.editShape('Glisser', mesh => {
      const result = slideEdges(mesh, keys, amount);
      moved = result.moved.length;
      return result.mesh;
    }, undefined, true);
    if (!ok) {
      // Refused (it should not be, once started): the slide made before comes back.
      if (undone) this.history.redo();
      this.sliding = undefined;
      return false;
    }
    this.sliding = { edges: keys, before, after: this.asset };
    const followed = this.mirrorFollowed ? `, ${this.mirrorFollowed} suivi(s) de l’autre côté` : '';
    this.message = moved ? `Glisser : ${moved} point(s) à ${Math.round(Math.abs(amount) * 100)} % ${amount > 0 ? 'd’un côté' : 'de l’autre'}${followed}.` : 'Glisser : rien ne bouge à 0 %.';
    this.emit('change');
    return true;
  }

  /** Ends a slide (the slider released): the next one starts from the document as it is. */
  endSlide() {
    this.sliding = undefined;
  }

  /**
   * Chamfers the chosen edges `width` wide, in the mesh's own units (Ctrl + B); the edges of the new
   * faces are chosen. `segments` above 1 rounds it (an arc across, docs/53 § 7.3 bis).
   */
  bevel(width: number, segments = 1) {
    // Point mode: the chosen corners are cut off (flat: an arc of a corner is not offered).
    if (this.element === 'vertex') return this.bevelVertices(width);
    const chosen = this.needEdges();
    if (!chosen) return false;
    const { edges: keys, side, added } = this.withImages({ edges: chosen });
    let made: number[] = [];
    const ok = this.editActive(segments > 1 ? 'Biseau arrondi' : 'Biseau', mesh => {
      const result = bevelEdges(mesh, keys, width, segments);
      made = result.faces;
      return result.mesh;
    }, undefined, mesh => this.sideOf(mesh, { edges: edgesOfFaces(mesh, made), faces: [], vertices: [] }, side));
    if (ok) this.report(`Biseau${segments > 1 ? ` arrondi (${segments} segments)` : ''} : ${keys.length} arête(s), ${made.length} face(s) ajoutée(s).`);
    if (ok) this.noteImages(added);
    return ok;
  }

  /** Cuts off the chosen vertices: a face closes each cut; it is chosen. */
  bevelVertices(width: number) {
    if (!this.selection.active || !this.activeMesh) {
      this.report('Choisissez d’abord un mesh (clic dans la vue ou dans l’arborescence).');
      return false;
    }
    if (!this.selection.vertices.length) {
      this.report('Choisissez des points (mode Point : clic sur un point, Maj pour en ajouter).');
      return false;
    }
    const { vertices: verts, side, added } = this.withImages({ vertices: this.selection.vertices });
    let made: number[] = [];
    const ok = this.editActive('Biseau des points', mesh => {
      const result = bevelVertices(mesh, verts, width);
      made = result.faces;
      return result.mesh;
    }, undefined, mesh => this.sideOf(mesh, { faces: [], vertices: [...verticesOf(mesh, made)], edges: [] }, side));
    if (ok) this.report(`Biseau : ${verts.length} point(s) coupé(s), ${made.length} face(s) ajoutée(s).`);
    if (ok) this.noteImages(added);
    return ok;
  }

  /**
   * Knife (« Couteau », docs/53 § 7.3 ter): cuts the active mesh along a plane given in its own
   * space — the view's drawn line and the eye make it. With faces chosen in Face mode, only those;
   * else every face. `keep` limits the cut to the drawn line (a face is cut only if both ends of
   * its cut are kept). The new edges become the choice, in the current element mode.
   */
  knife(plane: CutPlane, keep?: (point: Vec3) => boolean) {
    return this.knifePath([{ plane, ...(keep ? { keep } : {}) }]);
  }

  /**
   * « Couteau » along a line of several segments (docs/53 § 7.3 ter): each segment's cut, one after
   * the other, in one undo step. In Face mode with chosen faces, only those and the pieces cut from
   * them. A segment that crosses no face is passed; none crossing any is refused, nothing written.
   */
  /**
   * The faces the knife may cut: in Face mode with faces chosen, those (and, under Symétrie X,
   * their images); else all (undefined).
   */
  knifeFaces(): number[] | undefined {
    const picked = this.element === 'face' && this.selection.faces.length ? [...this.selection.faces] : undefined;
    return picked && this.modelMirror ? [...this.withImages({ faces: picked }).faces] : picked;
  }

  knifePath(cuts: readonly { plane: CutPlane; keep?: (point: Vec3) => boolean }[]) {
    if (!this.selection.active || !this.activeMesh) {
      this.report('Choisissez d’abord un mesh (clic dans la vue ou dans l’arborescence).');
      return false;
    }
    const mirrored = this.modelMirror;
    const chosen = this.knifeFaces();
    const images = mirrored ? mirroredCuts(cuts, this.mirrorAxis) : [];
    const drawn = cuts.length;
    let edges: number[] = [];
    let first = 0;
    let used = 0;
    let mirroredUsed = 0;
    const ok = this.editActive('Couteau', mesh => {
      first = mesh.nextFace;
      const made = new Set<number>();
      const points = new Set<number>();
      let current = mesh;
      for (const [index, cut] of [...cuts, ...images].entries()) {
        const faces = chosen ? [...chosen, ...current.faces.filter(face => face.id >= first).map(face => face.id)] : undefined;
        const result = knifeCut(current, cut.plane, { ...(faces ? { faces } : {}), ...(cut.keep ? { keep: cut.keep } : {}) });
        if (!result.edges.length) continue;
        if (index < drawn) used++; else mirroredUsed++;
        current = result.mesh;
        for (const key of result.edges) made.add(key);
        for (const v of result.vertices) points.add(v);
      }
      if (!made.size) throw new GeometryError(chosen ? 'Couteau : le trait ne traverse aucune des faces choisies d’un bord à l’autre.' : 'Couteau : le trait ne traverse aucune face d’un bord à l’autre.');
      // A later segment may have split an edge an earlier one made: its pieces, through the new
      // points lying on it, are chosen in its place.
      const present = new Set(edgesOfFaces(current, current.faces.map(face => face.id)));
      const final = current;
      edges = [...made].flatMap(key => {
        if (present.has(key)) return [key];
        const [a, b] = edgeEnds(key);
        const pa = vertexOf(final, a);
        const along = sub3(vertexOf(final, b), pa);
        const span = dot3(along, along);
        if (span < 1e-18) return [];
        const on = [...points].map(v => {
          const offset = sub3(vertexOf(final, v), pa);
          const t = dot3(offset, along) / span;
          const off = sub3(offset, [along[0] * t, along[1] * t, along[2] * t]);
          return { v, t, far: dot3(off, off) / span };
        }).filter(item => item.t > 1e-9 && item.t < 1 - 1e-9 && item.far < 1e-12).sort((p, q) => p.t - q.t).map(item => item.v);
        const chain = [a, ...on, b];
        const pieces = chain.slice(1).map((v, i) => edgeKey(chain[i]!, v));
        return pieces.filter(piece => present.has(piece));
      });
      edges = [...new Set(edges)];
      return current;
    }, undefined, mesh => {
      if (this.element === 'edge') return { edges, faces: [], vertices: [] };
      if (this.element === 'vertex') return { vertices: verticesOfEdges(edges), faces: [], edges: [] };
      // Face mode: the chosen faces and their new pieces.
      const kept = new Set(chosen ?? []);
      return { faces: mesh.faces.filter(face => kept.has(face.id) || face.id >= first).map(face => face.id), vertices: [], edges: [] };
    });
    const n = this.mirrorName;
    const side = !mirrored ? '' : mirroredUsed ? ` Symétrie ${n} : le trait refait de l’autre côté de ${n} = 0.` : ` Symétrie ${n} : rien de plus à couper de l’autre côté (le trait est sa propre image, ou n’y traverse aucune face).`;
    if (ok) this.report(`Couteau : ${edges.length} arête(s) ajoutée(s)${cuts.length > 1 ? ` en ${used} trait(s) sur ${cuts.length}` : ''}${chosen ? ' dans les faces choisies' : ''}.${side}`);
    return ok;
  }

  /** Removes the chosen edges by merging the two faces on their sides (same material only). */
  dissolveEdges() {
    const chosen = this.needEdges();
    if (!chosen) return false;
    const { edges: keys, added } = this.withImages({ edges: chosen });
    let count = 0;
    const ok = this.editActive('Dissoudre des arêtes', mesh => {
      const result = dissolveEdges(mesh, keys, face => face.color ?? this.asset.materials[face.material]?.color ?? 0xffffff);
      count = result.dissolved;
      return count ? result.mesh : mesh;
    }, undefined, () => ({ edges: [], faces: [], vertices: [] }));
    if (ok) this.report(count === keys.length ? `${count} arête(s) dissoute(s).` : `${count} arête(s) dissoute(s) sur ${keys.length} : une arête de bord, entre deux matériaux ou entre faces mal orientées reste.`);
    if (ok) this.noteImages(added);
    return ok;
  }

  /** Joins two chosen vertices of one face by a new edge: the face is cut in two (J). */
  connectVertices() {
    const verts = this.selection.vertices;
    if (this.element !== 'vertex' || verts.length !== 2) {
      this.report('Choisissez exactement deux sommets d’une même face (mode Point).');
      return false;
    }
    let edge: number | undefined;
    let image: readonly number[] | undefined;
    const mirrored = this.modelMirror;
    const ok = this.editActive('Relier deux sommets', mesh => {
      const result = connectVertices(mesh, verts[0]!, verts[1]!);
      if (!result) throw new Error('Ces deux sommets ne sont pas sur une même face, ou sont déjà reliés par une arête.');
      edge = result.edge;
      if (!mirrored) return result.mesh;
      // « Symétrie X » (docs/53 § 7.3 quinquies): the images of the two points joined too, in the
      // same step, unless the new edge is its own image (both points on the plane, or each the other's).
      const [ma] = mirrorImages(mesh, { vertices: [verts[0]!] }, 1e-4, this.mirrorAxis).vertices;
      const [mb] = mirrorImages(mesh, { vertices: [verts[1]!] }, 1e-4, this.mirrorAxis).vertices;
      if (ma === undefined || mb === undefined || ma === mb) { image = []; return result.mesh; }
      if (new Set([ma, mb, verts[0]!, verts[1]!]).size < 4 && edgeKey(ma, mb) === result.edge) { image = undefined; return result.mesh; }
      const other = connectVertices(result.mesh, ma, mb);
      image = other ? [ma, mb] : [];
      return other?.mesh ?? result.mesh;
    // A point on the plane is its own image: chosen once.
    }, undefined, () => ({ vertices: [...new Set([...verts, ...(image ?? [])])] }));
    if (ok && edge !== undefined) {
      const n = this.mirrorName;
      const side = !mirrored ? '' : image === undefined ? ` Symétrie ${n} : l’arête est sa propre image.`
        : image.length ? ` Symétrie ${n} : les deux images reliées de l’autre côté de ${n} = 0.` : ` Symétrie ${n} : pas d’image à relier de l’autre côté (points sans image, ou déjà reliés).`;
      this.report(`Face coupée : une nouvelle arête relie les deux sommets.${side}`);
    }
    return ok;
  }

  flip() {
    const { faces: chosen } = this.needFacesSafe() ?? {};
    if (!chosen) return false;
    const { faces, added } = this.withImages({ faces: chosen });
    const ok = this.editActive('Inverser les normales', mesh => flipFaces(mesh, faces));
    if (ok) this.noteImages(added);
    return ok;
  }

  smooth(on: boolean) {
    const { faces } = this.needFacesSafe() ?? {};
    if (!faces) return false;
    return this.editActive(on ? 'Ombrage lisse' : 'Ombrage plat', mesh => setSmooth(mesh, faces, on));
  }

  /**
   * « Symétriser » (docs/53 § 7.3 bis bis): the points of one side of the mesh's X = 0 take the
   * mirror places of the other's (to 1 cm), points within 1 mm of the plane go onto it. The side
   * of the chosen points leads (+X when nothing is chosen, or both sides are).
   */
  symmetrize() {
    const mesh = this.activeMesh;
    if (!mesh || !this.selection.active) { this.report('Choisissez d’abord un mesh (clic dans la vue ou dans l’arborescence).'); return false; }
    const { side } = this.withImagesSide();
    const lead: 1 | -1 = side < 0 ? -1 : 1;
    let result: ReturnType<typeof symmetrize> | undefined;
    const n = this.mirrorName;
    const axis = this.mirrorAxis;
    const ok = this.editActive('Symétriser', current => {
      result = symmetrize(current, lead, 0.01, 0.001, axis);
      if (!result.moved && !result.onPlane) throw new Error(result.unmatched ? `Symétriser : aucun point à moins de 1 cm de la place miroir d’un point de ${lead > 0 ? '+' : '−'}${n} (${result.unmatched} sans image).` : `Symétriser : le mesh est déjà symétrique en ${n}.`);
      return result.mesh;
    });
    if (ok && result) this.report(`Symétriser (${lead > 0 ? '+' : '−'}${n} vers l’autre côté) : ${result.moved} point(s) placé(s) en miroir, ${result.onPlane} remis sur le plan${result.unmatched ? `, ${result.unmatched} sans image à 1 cm près (laissés)` : ''}.`);
    return ok;
  }

  /** What is chosen with its images and its side (as `withImages`), « Symétrie X » on or off. */
  private withImagesSide() {
    return this.withImages({ faces: this.selection.faces, vertices: this.selection.vertices, edges: this.edges }, true);
  }

  /** « Image »: adds to the choice the images of what is chosen, across the mesh's X = 0. */
  selectMirror() {
    const id = this.selection.active;
    if (!id || !this.activeMesh) { this.report('Choisissez d’abord un mesh (clic dans la vue ou dans l’arborescence).'); return false; }
    const { faces, vertices, edges, added } = this.withImagesSide();
    const n = this.mirrorName;
    if (!added) { this.report(`Image : rien de plus — rien n’est choisi, ou ce qui l’est n’a pas d’image de l’autre côté de ${n} = 0.`); return false; }
    this.selectElements(id, this.element === 'face' ? faces : [], this.element === 'vertex' ? vertices : [], false, this.element === 'edge' ? edges : []);
    this.report(`Image : ${added} élément(s) ajouté(s) de l’autre côté de ${n} = 0.`);
    return true;
  }

  mirrorGeometry(axis: 0 | 1 | 2) {
    return this.editActive('Miroir de la géométrie', mesh => mirror(mesh, axis, true), undefined, () => ({ faces: [], vertices: [] }));
  }

  weld(distance: number) {
    let merged = 0;
    const ok = this.editActive('Souder les sommets proches', mesh => {
      const only = this.selection.faces.length || this.selection.vertices.length ? this.targetVertices(mesh) : undefined;
      const result = mergeByDistance(mesh, distance, only);
      merged = result.merged;
      return result.merged ? result.mesh : mesh;
    }, undefined, () => ({ vertices: [] }));
    if (ok) this.report(merged ? `${merged} sommet(s) soudé(s) (distance ${distance} m).` : 'Aucun sommet à souder à cette distance.');
    return ok;
  }

  fill() {
    let made = 0;
    const ok = this.editActive('Boucher les trous', mesh => {
      const result = fillHoles(mesh, this.material, this.color);
      made = result.faces.length;
      return made ? result.mesh : mesh;
    }, undefined, mesh => ({ faces: mesh.faces.slice(-made).map(face => face.id) }));
    if (ok) this.report(made ? `${made} trou(s) bouché(s).` : 'Aucun bord ouvert : le mesh est fermé.');
    return ok;
  }

  /**
   * « Séparer » (P, docs/106): the chosen faces — or those the chosen points or edges close —
   * become an element of their own, chosen. Returns its id (undefined: refused).
   */
  /** The faces the choice names: chosen faces, or those the chosen points or edges close. */
  private chosenFaces(mesh: EditableMesh): number[] {
    const edges = this.selection.edges ?? [];
    const chosen = new Set(this.element === 'edge' ? verticesOfEdges(edges) : this.selection.vertices);
    return this.element === 'face' ? [...this.selection.faces]
      : this.element === 'edge' ? facesOfEdges(mesh, edges) : mesh.faces.filter(face => face.verts.every(v => chosen.has(v))).map(face => face.id);
  }

  /** The choice made of `faces` of the active mesh, in the current kind of element. */
  private chooseFaces(mesh: EditableMesh, faces: readonly number[]): Partial<MeshSelection> {
    const vertices = verticesOf(mesh, faces);
    return { faces: [...faces], vertices: this.element === 'vertex' ? vertices : [], edges: this.element === 'edge' ? edgesOfFaces(mesh, faces) : [] };
  }

  /**
   * Maj + D (docs/106 § MESHS-5): a copy in place of the choice, as in Blender. In Modélisation
   * with points, edges or faces chosen, the faces they close are copied inside the same mesh;
   * otherwise the chosen elements. The copy is chosen (the view then makes it follow the pointer).
   * `key` merges the copy and its move into one step of « Annuler ».
   */
  duplicateHere(key?: string) {
    const mesh = this.mode === 'model' ? this.activeMesh : undefined;
    if (mesh && (this.selection.faces.length || this.selection.vertices.length || this.edges.length)) {
      const faces = this.chosenFaces(mesh);
      if (!faces.length) return this.report('Choisissez les faces à dupliquer (ou des points, des arêtes qui ferment des faces).'), false;
      let made: number[] = [];
      return this.editActive('Dupliquer la sélection', current => {
        const result = duplicateFaces(current, faces);
        made = result.faces;
        return result.mesh;
      }, key, next => ({ ...this.chooseFaces(next, made) }));
    }
    const ids = this.needNodesSafe();
    if (!ids) return false;
    return this.apply('Dupliquer', asset => {
      const made = duplicateNodes(asset, ids, false);
      return { asset: made.asset, select: { nodes: made.ids, active: made.ids[made.ids.length - 1]!, faces: [], vertices: [] } };
    }, key);
  }

  /**
   * Ctrl + C: keeps the choice in the atelier's clipboard, shared by every tab of Meshs. In
   * Modélisation with elements chosen, their faces; otherwise the chosen elements.
   */
  copy() {
    try {
      const mesh = this.mode === 'model' ? this.activeMesh : undefined;
      if (mesh && this.selection.active && (this.selection.faces.length || this.selection.vertices.length || this.edges.length)) {
        const faces = this.chosenFaces(mesh);
        meshClipboard.clip = copyFaces(this.asset, this.selection.active, faces);
        this.message = `${faces.length} face(s) copiée(s) — Ctrl + V pour coller, ici ou dans un autre onglet.`;
      } else {
        const ids = this.needNodesSafe();
        if (!ids) return false;
        meshClipboard.clip = copyNodes(this.asset, ids);
        this.message = `${ids.length} élément(s) copié(s) — Ctrl + V pour coller, ici ou dans un autre onglet.`;
      }
      this.emit('change');
      return true;
    } catch (error) {
      this.report(error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  /** Whether Ctrl + V has something to paste. */
  get canPaste() { return Boolean(meshClipboard.clip); }

  /**
   * Ctrl + V: the clipboard at the place it was copied from, chosen. Faces go into the mesh being
   * modelled (Modélisation), else into a new element; elements are added to the asset.
   */
  paste(key?: string) {
    const clip = meshClipboard.clip;
    if (!clip) return this.report('Rien à coller : copiez d’abord (Ctrl + C) des faces ou des éléments.'), false;
    const into = this.mode === 'model' && clip.kind === 'faces' && this.activeMesh && this.selection.active && !this.node(this.selection.active)?.locked ? this.selection.active : undefined;
    return this.apply('Coller', asset => {
      const pasted = pasteClip(asset, clip, into);
      if ('faces' in pasted) {
        const mesh = meshOf(pasted.asset, pasted.asset.nodes.find(node => node.id === pasted.into)!)!;
        return { asset: pasted.asset, select: { ...this.selection, nodes: [pasted.into], active: pasted.into, faces: [], vertices: [], edges: [], ...this.chooseFaces(mesh, pasted.faces) }, message: `${pasted.faces.length} face(s) collée(s).` };
      }
      return { asset: pasted.asset, select: { nodes: pasted.nodes, active: pasted.nodes[pasted.nodes.length - 1]!, faces: [], vertices: [] }, message: `${pasted.nodes.length} élément(s) collé(s).` };
    }, key);
  }

  separate(): string | undefined {
    let made: string | undefined;
    const ok = this.apply('Séparer', asset => {
      const id = this.needMesh();
      const mesh = this.activeMesh!;
      const faces = this.chosenFaces(mesh);
      if (!faces.length) throw new Error('Choisissez les faces à séparer (ou des points, des arêtes qui ferment des faces).');
      if (faces.length === mesh.faces.length) throw new Error('Toutes les faces sont choisies : l’élément est déjà seul.');
      const result = separateFaces(asset, id, faces);
      made = result.id;
      return { asset: result.asset, select: { nodes: [result.id], active: result.id, faces: [], vertices: [] }, message: 'Faces séparées en un élément ; son pivot se place avec l’outil « Pivot » (G).' };
    });
    return ok ? made : undefined;
  }

  // ——— Peinture et matériaux ———

  paint(scope: 'selection' | 'object' = 'selection') {
    const color = this.color;
    if (scope === 'object') return this.editActive('Peindre l’élément', mesh => paintFaces(mesh, mesh.faces.map(face => face.id), color));
    if (this.element === 'vertex' && this.selection.vertices.length) {
      const verts = this.selection.vertices;
      return this.editActive('Peindre des sommets', mesh => paintVertices(mesh, verts, color, face => face.color ?? this.asset.materials[face.material]?.color ?? 0));
    }
    const { faces } = this.needFacesSafe() ?? {};
    if (!faces) return false;
    return this.editActive('Peindre des faces', mesh => paintFaces(mesh, faces, color));
  }

  /** The colour under a face (pipette). */
  pick(node: string, face: number, vertex?: number) {
    const mesh = this.meshOf(node);
    const found = mesh?.faces.find(item => item.id === face);
    if (!found) return;
    // On a corner colour (vertex painting), the corner's; else the face's, else its material's.
    const corner = vertex !== undefined && found.corners ? found.corners[found.verts.indexOf(vertex)] : undefined;
    this.material = found.material;
    this.setColor(corner ?? found.color ?? this.asset.materials[found.material]?.color ?? this.color, 'Couleur prélevée');
  }

  // ——— Palette du niveau (docs/53 § 7.5) ———

  /** The colours of the level being edited, the reserved signal colours and the industrial base. */
  palette: LevelPalette = levelPalette(undefined);
  /** « Palette du niveau seulement »: the paint colour is one of the palette's. */
  paletteOnly = false;
  /** Peinture: the brush and the fill paint the whole element (« Élément ») instead of faces or points. */
  paintObject = false;
  /**
   * Peinture: radius of the brush in metres (0: the face or the point under the pointer only).
   * With a radius, a touch paints every face whose centre, or every point, of the touched element
   * lies within it of the point touched — measured in the asset's space, so a stretched element
   * keeps a round brush.
   */
  brushRadius = 0;

  setBrushRadius(metres: number) {
    this.brushRadius = Number.isFinite(metres) ? Math.min(1, Math.max(0, metres)) : 0;
    this.emit('palette');
  }

  setPalette(palette: LevelPalette) {
    this.palette = palette;
    this.emit('palette');
  }

  /**
   * Writes the room's fixed palette (`room.palette`, v52): set by the atelier's host, which commits
   * it as one step of the room's history and returns the new palette, or why it refused. Absent
   * (an atelier without a room): the palette can't be fixed.
   */
  writeRoomPalette?: (palette: string[] | undefined) => LevelPalette | string;

  /**
   * « Fixer la palette », « Ajouter à la palette » (the paint colour), « Retirer de la palette »
   * (the paint colour), « Libérer la palette »: the level's palette as its author wants it.
   */
  editPalette(kind: 'fix' | 'add' | 'remove' | 'release') {
    if (!this.writeRoomPalette) return void this.report('Pas de niveau ouvert : la palette du niveau ne peut pas être fixée.');
    const edit: PaletteEdit = kind === 'fix' ? fixPalette(this.palette)
      : kind === 'add' ? addToPalette(this.palette, this.color)
      : kind === 'remove' ? (this.palette.fixed ? removeFromPalette(this.palette, this.color) : { ok: false, reason: 'La palette n’est pas fixée : elle suit les couleurs du niveau.' })
      : { ok: true, palette: undefined };
    if (!edit.ok) return void this.report(edit.reason);
    const written = this.writeRoomPalette(edit.palette);
    if (typeof written === 'string') return void this.report(written);
    this.palette = written;
    const count = written.level.length;
    const said = kind === 'fix' ? `Palette du niveau fixée : ${count} couleur(s), gardée(s) avec le niveau.`
      : kind === 'add' ? `${colorName(this.color)} ajoutée à la palette du niveau (${count} couleur(s)).`
      : kind === 'remove' ? (written.fixed ? `${colorName(this.color)} retirée de la palette du niveau (${count} couleur(s)).` : 'Dernière couleur retirée : la palette suit de nouveau les couleurs du niveau.')
      : 'Palette libérée : elle suit de nouveau les couleurs du niveau.';
    // A strict palette keeps the paint colour in it (« Palette du niveau » seulement).
    const allowed = allowedColors(written);
    if (this.paletteOnly && allowed.length && !allowed.includes(this.color)) {
      this.setColor(this.color);
      this.report(`${said} Couleur de peinture ramenée à ${colorName(this.color)}.`);
    } else this.report(said);
    this.emit('palette');
  }

  setPaletteOnly(on: boolean) {
    this.paletteOnly = on;
    if (on) this.setColor(this.color);
    this.emit('palette');
  }

  setPaintObject(on: boolean) {
    if (on === this.paintObject) return;
    this.paintObject = on;
    this.emit('selection');
  }

  /**
   * The paint colour. Restricted to the palette, a colour outside it becomes the nearest allowed
   * one; a signal colour is accepted with a warning (reserved for indicators).
   */
  setColor(color: number, reason = 'Couleur') {
    const allowed = allowedColors(this.palette);
    const signal = signalOf(color);
    let next = color;
    if (this.paletteOnly && !signal && allowed.length && !allowed.includes(color)) {
      next = allowed.reduce((best, item) => (colorDistance(item, color) < colorDistance(best, color) ? item : best), allowed[0]!);
    }
    this.color = next;
    const name = `#${next.toString(16).padStart(6, '0')}`;
    if (signal) this.report(`${reason} : ${name} — couleur de signal « ${signal.label.replace(' (signal)', '')} », réservée aux témoins : un corps de cette couleur se lirait comme un signal.`);
    else if (next !== color) this.report(`${reason} : ramenée à ${name}, la plus proche de la palette du niveau.`);
    else this.report(`${reason} : ${name}.`);
    this.emit('palette');
  }

  private colorOfFace = (face: MeshFace) => face.color ?? this.asset.materials[face.material]?.color ?? 0;

  /**
   * One touch of the brush (Peinture): the face, the point or the whole element under the
   * pointer takes the paint colour. A stroke is one step of history (`key`); a touch on what
   * already has the colour changes nothing.
   */
  brush(node: string, face: number | undefined, vertex: number | undefined, key?: string, at?: Vec3) {
    const mesh = this.meshOf(node);
    if (!mesh) return false;
    // With a radius: what lies within it of the point touched (`at`, in the asset's space).
    const world = this.brushRadius > 0 && at ? worldMatrix(this.asset, node) : undefined;
    const near = (point: Vec3) => {
      const p = transformPoint(world!, point);
      return Math.hypot(p[0] - at![0], p[1] - at![1], p[2] - at![2]) <= this.brushRadius;
    };
    const color = this.color;
    const fallback = this.colorOfFace;
    let label = 'Pinceau';
    /** What each element gets: its faces, its points, or all of it. */
    const targets = new Map<string, { faces: Set<number>; vertices: Set<number>; whole: boolean }>();
    const target = (id: string) => {
      let found = targets.get(id);
      if (!found) targets.set(id, found = { faces: new Set(), vertices: new Set(), whole: false });
      return found;
    };
    if (this.paintObject) {
      target(node).whole = true;
      label = 'Pinceau (élément)';
    } else if (this.element === 'vertex') {
      if (vertex === undefined) {
        this.report('Le pinceau en mode Point peint le point visé : touchez un angle, ou passez en mode Face.');
        return false;
      }
      const verts = world ? [...new Set([vertex, ...verticesOf(mesh, mesh.faces.map(item => item.id)).filter(v => near(vertexOf(mesh, v)))])] : [vertex];
      for (const v of verts) target(node).vertices.add(v);
      label = 'Pinceau (points)';
    } else {
      const found = mesh.faces.find(item => item.id === face);
      if (!found) return false;
      const faces = world ? [found, ...mesh.faces.filter(item => item !== found && near(faceCenter(mesh, item)))] : [found];
      for (const item of faces) target(node).faces.add(item.id);
    }
    // « Symétrie X »: the same touch on the other side of the asset's X = 0, whatever element is there.
    if (this.paintMirror) this.mirrorTargets(node, target(node), target);
    const done = (id: string, wanted: { faces: Set<number>; vertices: Set<number>; whole: boolean }) => {
      const current = this.meshOf(id)!;
      if (wanted.whole) return current.faces.every(item => item.color === color && !item.corners);
      const faceDone = current.faces.filter(item => wanted.faces.has(item.id)).every(item => item.color === color && !item.corners);
      const vertexDone = [...wanted.vertices].every(v => current.faces.filter(item => item.verts.includes(v)).every(item => (item.corners ? item.corners[item.verts.indexOf(v)] : fallback(item)) === color));
      return faceDone && vertexDone;
    };
    if ([...targets].every(([id, wanted]) => done(id, wanted))) return true;
    return this.apply(label, asset => {
      let next = asset;
      for (const [id, wanted] of targets) {
        next = editMesh(next, id, current => {
          let painted = current;
          if (wanted.whole) painted = paintFaces(painted, painted.faces.map(item => item.id), color);
          if (wanted.faces.size) painted = paintFaces(painted, [...wanted.faces], color);
          if (wanted.vertices.size) painted = paintVertices(painted, [...wanted.vertices], color, fallback);
          return painted;
        });
      }
      return next;
    }, key);
  }

  /** Peinture: « Symétrie X » — the brush and the fill also paint the mirror image across the asset's X = 0. */
  paintMirror = false;

  setPaintMirror(on: boolean) {
    if (on === this.paintMirror) return;
    this.paintMirror = on;
    const n = this.mirrorName;
    this.report(on ? `Symétrie ${n} : le pinceau et le remplissage peignent aussi l’autre côté (${n} = 0 de l’asset).` : `Symétrie ${n} arrêtée.`);
    this.emit('palette');
  }

  /** Face centres and points of every element in the asset's space, by cell, for « Symétrie X ». */
  private mirrorIndex?: { asset: MeshAsset; step: number; faces: Map<string, { node: string; face: number }[]>; vertices: Map<string, { node: string; vertex: number }[]> };

  private mirrorLookup() {
    if (this.mirrorIndex?.asset === this.asset) return this.mirrorIndex;
    const faces = new Map<string, { node: string; face: number }[]>();
    const vertices = new Map<string, { node: string; vertex: number }[]>();
    // Cells of 0.1 mm: two points closer than that are the same point.
    const step = 1e-4;
    const cell = (p: Vec3) => p.map(value => Math.round(value / step)).join(',');
    for (const item of this.asset.nodes) {
      if (item.collider) continue;
      const mesh = meshOf(this.asset, item);
      if (!mesh) continue;
      const matrix = worldMatrix(this.asset, item.id);
      for (const face of mesh.faces) {
        const key = cell(transformPoint(matrix, faceCenter(mesh, face)));
        faces.set(key, [...(faces.get(key) ?? []), { node: item.id, face: face.id }]);
      }
      for (const v of new Set(mesh.faces.flatMap(face => face.verts))) {
        const key = cell(transformPoint(matrix, vertexOf(mesh, v)));
        vertices.set(key, [...(vertices.get(key) ?? []), { node: item.id, vertex: v }]);
      }
    }
    this.mirrorIndex = { asset: this.asset, step, faces, vertices };
    return this.mirrorIndex;
  }

  /** Adds to `target` the mirror images, across the asset's X = 0, of what `node` gets. */
  private mirrorTargets(node: string, wanted: { faces: Set<number>; vertices: Set<number>; whole: boolean }, target: (id: string) => { faces: Set<number>; vertices: Set<number>; whole: boolean }) {
    const mesh = this.meshOf(node);
    if (!mesh) return;
    const index = this.mirrorLookup();
    const matrix = worldMatrix(this.asset, node);
    // The cell of the mirror point and its neighbours (a point on a cell's border).
    const around = <T>(map: Map<string, T[]>, p: Vec3) => {
      const base = reflect(p, this.mirrorAxis).map(value => Math.round(value / index.step));
      const found: T[] = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        found.push(...(map.get(`${base[0]! + dx},${base[1]! + dy},${base[2]! + dz}`) ?? []));
      }
      return found;
    };
    const faces = wanted.whole ? mesh.faces.map(face => face.id) : [...wanted.faces];
    for (const id of faces) {
      const face = mesh.faces.find(item => item.id === id);
      if (!face) continue;
      for (const match of around(index.faces, transformPoint(matrix, faceCenter(mesh, face)))) {
        // A locked element on the other side stays as it is (the stroke still paints this side).
        if (this.node(match.node)?.locked) continue;
        if (wanted.whole) target(match.node).whole = true;
        else target(match.node).faces.add(match.face);
      }
    }
    for (const v of wanted.vertices) {
      for (const match of around(index.vertices, transformPoint(matrix, vertexOf(mesh, v)))) {
        if (!this.node(match.node)?.locked) target(match.node).vertices.add(match.vertex);
      }
    }
  }

  /** « Remplir »: the faces of the same colour joined to `face` (Élément: the whole element). */
  fillAt(node: string, face: number) {
    const whole = this.meshOf(node);
    if (!whole) return false;
    // Hidden faces (« Cacher ») are left as they are: the region is the one the view shows.
    const mesh = shownMesh(whole, this.hidden.get(node));
    const color = this.color;
    const region = this.paintObject ? mesh.faces.map(item => item.id) : colorRegion(mesh, face, this.colorOfFace);
    if (!region.length) return false;
    const targets = new Map<string, { faces: Set<number>; vertices: Set<number>; whole: boolean }>([[node, { faces: new Set(region), vertices: new Set(), whole: false }]]);
    if (this.paintMirror) {
      this.mirrorTargets(node, targets.get(node)!, id => {
        let found = targets.get(id);
        if (!found) targets.set(id, found = { faces: new Set(), vertices: new Set(), whole: false });
        return found;
      });
    }
    const ok = this.apply('Remplir', asset => [...targets].reduce((next, [id, wanted]) => editMesh(next, id, current => paintFaces(current, [...wanted.faces], color)), asset));
    if (ok) this.report(`Remplir : ${region.length} face(s) de même couleur peinte(s).`);
    return ok;
  }

  /** Faces of the asset whose colour is outside the level palette (signal colours count as in it). */
  offPalette() {
    const allowed = new Set([...allowedColors(this.palette), ...this.palette.signals.map(item => item.color)]);
    let faces = 0;
    for (const node of this.asset.nodes) {
      if (!node.mesh) continue;
      for (const face of node.mesh.faces) {
        const colors = face.corners ?? [this.colorOfFace(face)];
        if (colors.some(value => !allowed.has(value))) faces++;
      }
    }
    return faces;
  }

  /**
   * « Remplacer »: the colour of the chosen face (or point, or the active element's first face)
   * becomes the brush's colour everywhere in the asset — faces and corners, locked elements left.
   * One step of history.
   */
  replaceColor() {
    const mesh = this.activeMesh;
    const face = mesh?.faces.find(item => item.id === this.selection.faces[0])
      ?? (this.selection.vertices.length ? mesh?.faces.find(item => item.verts.includes(this.selection.vertices[0]!)) : undefined);
    if (!mesh || !face) {
      this.report('Remplacer : choisissez une face (ou un point) de la couleur à remplacer, puis la couleur du pinceau.');
      return false;
    }
    const vertex = this.selection.faces.length ? undefined : this.selection.vertices[0];
    const corner = vertex !== undefined && face.corners ? face.corners[face.verts.indexOf(vertex)] : undefined;
    const from = corner ?? this.colorOfFace(face);
    const to = this.color;
    const hex = (value: number) => `#${value.toString(16).padStart(6, '0')}`;
    if (from === to) {
      this.report(`Remplacer : la face est déjà de la couleur du pinceau (${hex(to)}).`);
      return false;
    }
    let changed = 0;
    let locked = 0;
    const ok = this.apply('Remplacer une couleur', asset => {
      let next = asset;
      for (const node of asset.nodes) {
        if (!node.mesh) continue;
        if (node.locked) {
          if (replaceColor(node.mesh, from, to, this.colorOfFace).changed) locked++;
          continue;
        }
        next = editMesh(next, node.id, item => {
          const result = replaceColor(item, from, to, this.colorOfFace);
          changed += result.changed;
          return result.mesh;
        });
      }
      return next;
    });
    if (ok) this.report(`Remplacer ${hex(from)} par ${hex(to)} : ${changed} face(s)${locked ? ` ; ${locked} élément(s) verrouillé(s) laissé(s)` : ''}.`);
    return ok;
  }

  /** « Ramener à la palette »: every face of the asset takes the nearest colour of the palette (one step). */
  snapToPalette() {
    const allowed = allowedColors(this.palette);
    const signals = new Set(this.palette.signals.map(item => item.color));
    let changed = 0;
    const ok = this.apply('Ramener à la palette', asset => {
      let next = asset;
      for (const node of asset.nodes) {
        if (!node.mesh || node.locked) continue;
        next = editMesh(next, node.id, mesh => {
          const result = snapColors(mesh, allowed, this.colorOfFace, signals);
          changed += result.changed;
          return result.mesh;
        });
      }
      return next;
    });
    if (ok) this.report(changed ? `${changed} face(s) ramenée(s) à la palette du niveau.` : 'Toutes les couleurs sont déjà dans la palette du niveau.');
    return ok;
  }

  assignMaterial(material: number) {
    const { faces } = this.needFacesSafe() ?? {};
    if (!faces) return false;
    return this.editActive('Affecter le matériau', mesh => setMaterial(mesh, faces, material));
  }

  addMaterial(material: AssetMaterial) {
    return this.apply('Nouveau matériau', asset => {
      const made = addMaterial(asset, material);
      this.material = made.index;
      return made.asset;
    });
  }

  updateMaterial(index: number, patch: Partial<AssetMaterial>, key?: string) {
    return this.apply('Modifier le matériau', asset => updateMaterial(asset, index, patch), key);
  }

  removeMaterial(index: number) {
    return this.apply('Supprimer le matériau', asset => {
      if (materialUses(asset, index)) throw new Error('Ce matériau est utilisé : affectez d’abord ses faces à un autre matériau.');
      this.material = 0;
      return removeMaterial(asset, index);
    });
  }

  materialUses(index: number) { return materialUses(this.asset, index); }

  /**
   * Apparence (docs/59 § 5): the chosen faces become a zone of their own (a new material with the
   * current colour, lit when `emissive`), in one step. The faces keep their painted colours.
   */
  newZone(emissive = false) {
    const { faces } = this.needFacesSafe() ?? {};
    if (!faces) return false;
    const label = `${emissive ? 'Zone lumineuse' : 'Zone'} ${this.asset.materials.length + 1}`;
    return this.apply(emissive ? 'Zone lumineuse' : 'Nouvelle zone', asset => {
      const made = addMaterial(asset, { label, color: this.color, roughness: emissive ? 0.4 : 0.7, metalness: emissive ? 0 : 0.1, ...(emissive ? { emissive: this.color } : {}) });
      const next = editMesh(made.asset, this.needMesh(), mesh => setMaterial(mesh, faces, made.index));
      this.material = made.index;
      return { asset: next, select: this.selection, message: `${faces.length} face(s) dans « ${label} »${emissive ? ', lumineuse en jeu' : ''}.` };
    });
  }

  /**
   * Panneau (lot MR-6, docs/59 § 10): a flat panel `width` × `height` m carrying an image of the
   * texture store or a text, on a zone of its own (the picture is drawn at the game's size when
   * published). Placed like a primitive, selected.
   */
  addPanel(picture: NonNullable<AssetMaterial['picture']>, size: { width: number; height: number }, label: string) {
    const mesh = panelMesh(size.width, size.height);
    return this.apply(`Ajouter ${label}`, asset => {
      const made = addMaterial(asset, {
        label, color: picture.kind === 'text' ? 0xf4f1e8 : 0xffffff, roughness: 0.8, metalness: 0, picture: { ...picture, density: picture.density ?? DEFAULT_DENSITY },
      });
      const placed = addMeshNode(made.asset, { ...mesh, faces: mesh.faces.map(face => ({ ...face, material: made.index })) }, label);
      this.material = made.index;
      return { asset: placed.asset, select: { nodes: [placed.id], active: placed.id, faces: [], vertices: [] }, message: `« ${label} » ajouté : l’image est réduite à sa taille en jeu à la publication (réglez la netteté dans Apparence).` };
    });
  }

  /**
   * Changes what a zone's panel shows (its picture), or removes it (`undefined`). A first picture
   * needs no UV work: the zone's faces without UVs are laid flat, the picture whole on each piece.
   */
  setPicture(index: number, picture: AssetMaterial['picture'], key?: string) {
    return this.lay(picture ? 'Modifier le panneau' : 'Retirer l’image', index, { picture }, key);
  }

  /** The relief of a zone (docs/225): an image laid by the same UVs, or nothing. */
  setRelief(index: number, relief: AssetMaterial['relief'], key?: string) {
    return this.lay(relief ? 'Régler le relief' : 'Retirer le relief', index, { relief }, key);
  }

  private lay(label: string, index: number, patch: Pick<Partial<AssetMaterial>, 'picture' | 'relief'>, key?: string) {
    return this.apply(label, asset => {
      let next = updateMaterial(asset, index, patch);
      let laid = false;
      const before = asset.materials[index];
      if ((patch.picture || patch.relief) && !before?.picture && !before?.relief) {
        for (const node of asset.nodes) {
          if (!node.mesh || node.locked || node.collider) continue;
          const bare = node.mesh.faces.filter(face => face.material === index && !face.uvs).map(face => face.id);
          if (!bare.length) continue;
          laid = true;
          next = editMesh(next, node.id, mesh => fillPieces(unwrapFaces(mesh, bare), bare));
        }
      }
      return laid ? { asset: next, message: 'Zone dépliée : l’image est posée sur chaque morceau. Pour l’ajuster : Outils › « UV (option) ».' } : next;
    }, key);
  }

  // ——— UV ———

  /** « UV (option) » of Apparence is open: a click chooses edges, the seams show (docs/181). */
  uvOpen = false;
  /** Width over height of the image a zone shows (the atelier knows the images; 1 without one). */
  imageRatio: (material: number) => number = () => 1;

  setUvOpen(on: boolean) {
    if (on === this.uvOpen || on && this.mode !== 'paint') return;
    this.uvOpen = on;
    if (on && !this.activeMesh) {
      // One element: nothing to choose.
      const meshes = this.asset.nodes.filter(node => !node.collider && this.meshOf(node.id));
      if (meshes.length === 1) this.selection = { nodes: [meshes[0]!.id], active: meshes[0]!.id, faces: [], vertices: [] };
    }
    // Emits once: `setElement` does when the kind of choice changes.
    const element: ElementMode = on ? 'edge' : 'face';
    if (this.element === element) this.emit('selection'); else this.setElement(element);
  }

  /** The seams shown in the view: the cuts of the unfolding and those asked for. */
  shownSeams(): ReadonlySet<number> | undefined {
    const mesh = this.uvOpen ? this.activeMesh : undefined;
    return mesh ? new Set([...openEdges(mesh), ...seamsOf(mesh)]) : undefined;
  }

  /** The faces a UV command works on: the chosen ones, else the whole element. */
  private uvFaces(mesh: EditableMesh) {
    return this.selection.faces.length ? this.selection.faces : mesh.faces.map(face => face.id);
  }

  /** What the unfolding of the active element looks like now, for the message of a command. */
  uvSummary() {
    const mesh = this.activeMesh;
    if (!mesh) return undefined;
    return { pieces: uvPieces(mesh).length, stretch: uvStretch(mesh, mesh.faces.map(face => face.id), this.imageRatio) };
  }

  private uvReport(done: string) {
    const summary = this.uvSummary();
    if (summary) this.report(`${done} : ${summary.pieces} morceau${summary.pieces > 1 ? 'x' : ''}, étirement ${summary.stretch} %.`);
    return true;
  }

  /** « Déplier »: the chosen faces (else the element) flat, opened along their sharp edges. */
  unwrap() {
    return this.editActive('Déplier', mesh => unwrapFaces(mesh, this.uvFaces(mesh), undefined, this.imageRatio)) && this.uvReport('Déplié');
  }

  /** « Couper » / « Recoller » the chosen edges (else the outline of the chosen faces). */
  cutSeams(open: boolean) {
    const label = open ? 'Couper des arêtes' : 'Recoller des arêtes';
    let still = 0;
    const done = this.editActive(label, mesh => {
      const faces = new Set(this.selection.faces);
      const edges = this.edges.length ? this.edges : [...edgeFaces(mesh)]
        .filter(([, pair]) => pair.length === 2 && pair.filter(index => faces.has(mesh.faces[index]!.id)).length === 1).map(([key]) => key);
      if (!edges.length) throw new Error('Choisissez d’abord des arêtes (clic ; Maj : plusieurs ; Alt : une boucle).');
      const next = changeSeams(mesh, edges, open, this.imageRatio);
      const cut = openEdges(next);
      still = open ? 0 : edges.filter(key => cut.has(key)).length;
      return next;
    });
    if (!done) return false;
    if (still) {
      this.report(`${still} arête${still > 1 ? 's restent ouvertes' : ' reste ouverte'} : la forme ne tient pas à plat sans cette coupe.`);
      return true;
    }
    return this.uvReport(open ? 'Coupé' : 'Recollé');
  }

  /** The commands of « Dépliage » on the pieces chosen (else all of the element). */
  arrangeUv(how: 'turn' | 'mirror' | 'fill' | 'pack') {
    const labels = { turn: 'Tourner des morceaux d’UV', mirror: 'Retourner des morceaux d’UV', fill: 'Toute l’image', pack: 'Ranger les morceaux d’UV' };
    return this.editActive(labels[how], mesh => {
      const faces = this.uvFaces(mesh);
      if (how === 'fill') return fillPieces(mesh, faces);
      // « Ranger » is for the whole element: a part alone would land on the others.
      if (how === 'pack') return packPieces(mesh, mesh.faces.map(face => face.id), this.imageRatio);
      return turnPieces(mesh, faces, how, this.imageRatio);
    });
  }

  /** Moves (`du`, `dv`) and scales (about `at`) the pieces of these faces: a drag in « Dépliage ». */
  dragUv(faces: readonly number[], change: { du?: number; dv?: number; factor?: number; at?: readonly [number, number] }, key: string) {
    const { du = 0, dv = 0, factor = 1, at = [0, 0] } = change;
    return this.editActive('Placer des morceaux d’UV', mesh => mapUv(mesh, piecesWith(mesh, faces).flat(), (u, v) => [at[0] + (u - at[0]) * factor + du, at[1] + (v - at[1]) * factor + dv]), key);
  }

  project(kind: 'box' | 'planar-x' | 'planar-y' | 'planar-z' | 'cylinder', density = 1) {
    return this.editActive('Projection UV', mesh => {
      const faces = this.selection.faces.length ? this.selection.faces : mesh.faces.map(face => face.id);
      if (kind === 'box') return projectBox(mesh, faces, density);
      if (kind === 'cylinder') return projectCylinder(mesh, faces, density);
      return projectPlanar(mesh, faces, kind === 'planar-x' ? 0 : kind === 'planar-y' ? 1 : 2, density);
    });
  }

  clearUv() {
    return this.editActive('Retirer les UV', mesh => {
      const chosen = new Set(this.selection.faces.length ? this.selection.faces : mesh.faces.map(face => face.id));
      return { ...mesh, faces: mesh.faces.map(face => {
        if (!chosen.has(face.id) || !face.uvs) return face;
        const { uvs: _uvs, ...rest } = face;
        void _uvs;
        return rest;
      }) };
    });
  }

  uvMissing() {
    const mesh = this.activeMesh;
    return mesh ? facesWithoutUv(mesh).length : 0;
  }

  // ——— Optimisation ———

  diagnostics() {
    const mesh = this.activeMesh;
    return mesh ? diagnose(mesh) : undefined;
  }

  summary() {
    const summary = summarize(this.asset, this.options.resolve);
    return { ...summary, budget: budgetAdvice(this.asset, summary.triangles), family: assetFamilies[this.asset.family] };
  }

  /** Cleaning of the active mesh: welding, degenerate faces, loose vertices, consistent winding. */
  clean(distance = 0.0005) {
    const report: string[] = [];
    const ok = this.editActive('Nettoyer le mesh', mesh => {
      let next = mesh;
      const welded = mergeByDistance(next, distance);
      if (welded.merged) { next = welded.mesh; report.push(`${welded.merged} sommet(s) soudé(s)`); }
      const degenerate = removeDegenerate(next);
      if (degenerate.removed) { next = degenerate.mesh; report.push(`${degenerate.removed} face(s) dégénérée(s) retirée(s)`); }
      const winding = unifyWinding(next);
      if (winding.flipped) { next = winding.mesh; report.push(`${winding.flipped} face(s) réorientée(s)`); }
      const isolated = removeIsolated(next);
      if (isolated.removed) { next = isolated.mesh; report.push(`${isolated.removed} sommet(s) isolé(s) retiré(s)`); }
      return report.length ? next : mesh;
    }, undefined, () => ({ faces: [], vertices: [] }));
    if (ok) this.report(report.length ? `Nettoyage : ${report.join(', ')}.` : 'Rien à nettoyer : le mesh est propre.');
    return ok;
  }

  /** « Simplifier »: part of the triangles kept (`ratio`), the error allowed as a share of the element's size. */
  simplifyRatio = 0.5;
  simplifyTolerance = 0.01;

  setSimplify(ratio: number, tolerance: number) {
    this.simplifyRatio = Math.min(0.95, Math.max(0.05, ratio));
    this.simplifyTolerance = Math.min(0.2, Math.max(0.001, tolerance));
    this.emit('selection');
  }

  /**
   * « Simplifier » (docs/53 § 7.3 octies): fewer triangles for the active mesh, protected faces,
   * borders and colour outlines untouched, never further from the shape than the tolerance. A closed
   * mesh that would not stay closed is refused.
   */
  simplify(ratio = this.simplifyRatio, tolerance = this.simplifyTolerance) {
    let note = '';
    const node = this.node(this.selection.active);
    const ok = this.editActive('Simplifier le mesh', mesh => {
      const box = bounds(mesh);
      if (!box) throw new Error('Ce mesh n’a pas de sommet.');
      const size = Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]);
      const before = diagnose(mesh);
      const result = decimate(mesh, Math.floor(before.triangles * ratio), { locked: node?.protectedFaces ?? [], maxDistance: size * tolerance });
      if (result.after === result.before) {
        note = `Rien à simplifier sans s’écarter de plus de ${(tolerance * 100).toLocaleString('fr-FR')} % de la taille : essayez un écart plus grand.`;
        return mesh;
      }
      if (before.closed && !diagnose(result.mesh).closed) throw new Error('La simplification ouvrirait le mesh : rien n’est changé.');
      const share = Math.round((result.after / result.before) * 100);
      note = `Simplifier : ${result.before} → ${result.after} triangles (${share} %)${result.after > Math.floor(result.before * ratio) ? ', arrêté par l’écart permis' : ''}${result.uvDropped ? ` ; ${result.uvDropped} face(s) sans UV à refaire` : ''}.`;
      return result.mesh;
    }, undefined, () => ({ faces: [], vertices: [] }));
    if (note) this.report(note);
    return ok && !note.startsWith('Rien');
  }

  shareMaterials() {
    let removed = 0;
    const ok = this.apply('Partager les matériaux identiques', asset => {
      const result = shareMaterials(asset);
      removed = result.removed;
      return result.asset;
    });
    if (ok) this.report(removed ? `${removed} matériau(x) identique(s) partagé(s) : moins d’appels de dessin.` : 'Aucun matériau en double.');
    return ok;
  }

  // ——— Configuration ———

  configure(patch: Partial<Pick<MeshAsset, 'label' | 'family' | 'tags' | 'status'>> & { config?: Partial<MeshAsset['config']> }) {
    return this.apply('Configurer l’asset', asset => {
      const next = { ...asset, ...patch, config: { ...asset.config, ...patch.config } };
      // Checked, not copied: the nodes and their meshes keep their identity (shared history, kept GPU buffers).
      checkMeshAsset(next);
      return next;
    });
  }

  // ——— Collisions (lot M10, docs/53 § 7.7) ———

  /** Makes the chosen elements collision boxes of the asset (`on`), or visible pieces again. */
  setCollider(on: boolean, ids: readonly string[] = this.selection.nodes) {
    if (!ids.length) {
      this.report('Choisissez d’abord les éléments (dans la vue ou l’arborescence).');
      return false;
    }
    const labels = ids.map(id => `« ${this.node(id)?.label ?? id} »`).join(', ');
    return this.apply(on ? 'Boîte de collision' : 'Pièce visible', asset => ({
      asset: setColliders(asset, ids, on),
      message: on ? `${labels} : boîte de collision, non dessinée en jeu.` : `${labels} : de nouveau dessiné.`,
    }));
  }

  /** A new collision box around the chosen elements (everything drawn when none is chosen); it is chosen. */
  addCollider() {
    const ids = this.selection.nodes.length ? this.selection.nodes : this.asset.nodes.filter(node => !node.parent).map(node => node.id);
    return this.apply('Ajouter une boîte de collision', asset => {
      const made = colliderAround(asset, ids, size => buildPrimitive('box', { w: size[0], h: size[1], d: size[2] }));
      return { asset: made.asset, select: { nodes: [made.id], active: made.id, faces: [], vertices: [] }, message: 'Boîte de collision ajoutée : déplacez-la, mettez-la à l’échelle ou modelez-la.' };
    });
  }

  /** Removes the chosen collision boxes (Collisions never removes a drawn piece). */
  removeColliders() {
    if (!this.selection.nodes.length || !this.selection.nodes.every(id => this.node(id)?.collider)) {
      this.report('Choisissez d’abord une boîte de collision.');
      return false;
    }
    return this.remove();
  }

  /** What the published model will collide with: its boxes, or why it keeps the entity box. */
  colliders() {
    const summary = this.summary();
    const size = summary.size.map(value => Math.min(MODEL_LIMITS.maxSize, Math.max(MODEL_LIMITS.minSize, value))) as Vec3;
    return manifestColliders(this.asset, { size, center: summary.center });
  }

  // ——— Pièces mobiles (lot M10, docs/53 § 7.6) ———

  /** « Essayer »: the share (0..1) each part is shown at in the view; never saved. */
  preview = new Map<string, number>();

  /** Makes a node (default: the active one) a moving part: a quarter turn about its own Y. */
  addPart(nodeId = this.selection.active) {
    const node = this.node(nodeId);
    if (!node) {
      this.report('Choisissez d’abord l’élément qui bouge (une porte, un couvercle, un bras…).');
      return false;
    }
    if (this.asset.config.parts.some(part => part.node === node.id)) {
      this.report(`« ${node.label} » est déjà une pièce mobile.`);
      return false;
    }
    if (this.asset.config.parts.length >= ASSET_PART_LIMIT) {
      this.report(`Au plus ${ASSET_PART_LIMIT} pièces mobiles par asset (limite des modèles importés).`);
      return false;
    }
    const base = node.label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^[^a-z]+/, '').slice(0, 24) || 'piece';
    let id = base;
    for (let n = 2; [...this.asset.config.parts, ...this.asset.skin?.clips ?? []].some(item => item.id === id); n++) id = `${base}-${n}`;
    const part: AssetPart = { id, node: node.id, kind: 'turn', axis: 'y', travel: 90, input: 'in', seconds: 0.4 };
    const ok = this.setParts('Pièce mobile', [...this.asset.config.parts, part]);
    if (ok) this.report(`« ${node.label} » devient la pièce mobile « ${id} » : elle tourne autour de son origine (le pivot). Placez le pivot, puis essayez.`);
    return ok;
  }

  updatePart(id: string, patch: Partial<Omit<AssetPart, 'id' | 'node'>>, key?: string) {
    if (!this.asset.config.parts.some(part => part.id === id)) return false;
    // A setting given as undefined is removed from the document (notches cleared).
    const merge = (part: AssetPart) => Object.fromEntries(Object.entries({ ...part, ...patch }).filter(([, value]) => value !== undefined)) as AssetPart;
    return this.setParts('Régler la pièce mobile', this.asset.config.parts.map(part => (part.id === id ? merge(part) : part)), key);
  }

  removePart(id: string) {
    this.preview.delete(id);
    return this.setParts('Retirer la pièce mobile', this.asset.config.parts.filter(part => part.id !== id));
  }

  private setParts(label: string, parts: AssetPart[], key?: string) {
    return this.apply(label, asset => {
      // A part taken away leaves the clips that moved it.
      const next = { ...asset, config: { ...asset.config, parts, clips: keepClipParts(asset.config.clips, parts), ...(parts.length ? { role: 'articulated' as const } : {}) } };
      checkMeshAsset(next);
      return next;
    }, key);
  }

  // ——— Clips (document v5, docs/53 § 7.6 bis) ———

  /** Parts free to join a clip (each part is moved by one clip at most). */
  freeParts() {
    const used = new Set(this.asset.config.clips.flatMap(clip => clip.parts));
    return this.asset.config.parts.filter(part => !used.has(part.id));
  }

  /** What plays an animation of the skeleton (docs/225). */
  updateSkinClip(id: string, patch: Partial<Pick<AssetSkinClip, 'input' | 'positions'>>) {
    return this.apply('Régler l’animation', asset => {
      if (!asset.skin) return asset;
      const clips = asset.skin.clips.map(clip => (clip.id === id ? Object.fromEntries(Object.entries({ ...clip, ...patch }).filter(([, value]) => value !== undefined)) as AssetSkinClip : clip));
      const next = { ...asset, skin: { ...asset.skin, clips } };
      checkMeshAsset(next);
      return next;
    });
  }

  removeSkinClip(id: string) {
    return this.apply('Retirer l’animation', asset => (asset.skin ? { ...asset, skin: { ...asset.skin, clips: asset.skin.clips.filter(clip => clip.id !== id) } } : asset));
  }

  removeSkin() {
    return this.apply('Retirer le squelette', asset => ({ asset: withoutSkin(asset), message: 'Squelette retiré : la forme reste au repos, sans animation.' }));
  }

  /** A new clip moving every free part: from rest at 0 s to full travel at 1 s. */
  addClip() {
    const parts = this.freeParts();
    if (!parts.length) {
      this.report(this.asset.config.parts.length ? 'Chaque pièce mobile est déjà dans un clip : retirez-la d’un clip, ou ajoutez une pièce.' : 'Un clip anime des pièces mobiles : rendez d’abord un élément mobile.');
      return false;
    }
    if (this.asset.config.clips.length + (this.asset.skin?.clips.length ?? 0) >= ASSET_CLIP_LIMIT) {
      this.report(`Au plus ${ASSET_CLIP_LIMIT} clips par asset (limite des modèles importés).`);
      return false;
    }
    const taken = new Set([...this.asset.config.parts, ...this.asset.config.clips, ...this.asset.skin?.clips ?? []].map(item => item.id));
    let id = 'clip';
    for (let n = 2; taken.has(id); n++) id = `clip-${n}`;
    const clip: AssetClip = { id, input: 'in', parts: parts.map(part => part.id), keys: [{ at: 0, shares: parts.map(() => 0) }, { at: 1, shares: parts.map(() => 1), ease: 'smooth' }] };
    const ok = this.setClips('Nouveau clip', [...this.asset.config.clips, clip]);
    if (ok) this.report(`Clip « ${id} » : ${parts.map(part => `« ${part.id} »`).join(', ')} du repos (0 s) à fond (1 s). Ajoutez des clés, réglez les parts, puis « Jouer ».`);
    return ok;
  }

  private clip(id: string) {
    return this.asset.config.clips.find(clip => clip.id === id);
  }

  private changeClip(label: string, id: string, change: (clip: AssetClip) => AssetClip | string, key?: string) {
    const clip = this.clip(id);
    if (!clip) return false;
    const next = change(clip);
    if (typeof next === 'string') {
      this.report(next);
      return false;
    }
    // Nothing changed (a value set to what it was): no step of history.
    if (next === clip || JSON.stringify(next) === JSON.stringify(clip)) return true;
    return this.setClips(label, this.asset.config.clips.map(item => (item.id === id ? next : item)), key);
  }

  /** Input and notches of a clip (`positions: undefined` clears the notches). */
  updateClip(id: string, patch: Partial<Pick<AssetClip, 'input' | 'positions'>>) {
    return this.changeClip('Régler le clip', id, clip => Object.fromEntries(Object.entries({ ...clip, ...patch }).filter(([, value]) => value !== undefined)) as AssetClip);
  }

  /** Adds a part to a clip (at rest in every key) or takes it out (the last part stays). */
  setClipPart(id: string, part: string, on: boolean) {
    return this.changeClip(on ? 'Pièce dans le clip' : 'Pièce hors du clip', id, clip => {
      const index = clip.parts.indexOf(part);
      if (on === index >= 0) return clip;
      if (on) {
        if (!this.freeParts().some(item => item.id === part)) return `La pièce « ${part} » est déjà animée par un autre clip.`;
        return { ...clip, parts: [...clip.parts, part], keys: clip.keys.map(key => ({ ...key, shares: [...key.shares, 0] })) };
      }
      if (clip.parts.length === 1) return 'Un clip anime au moins une pièce : retirez plutôt le clip.';
      return { ...clip, parts: clip.parts.filter(item => item !== part), keys: clip.keys.map(key => ({ ...key, shares: key.shares.filter((_, k) => k !== index) })) };
    });
  }

  /**
   * A key at `at` seconds (default: one second after the last, 30 s at most) holding the pose the
   * clip shows there. Its arrival is that of the key after it (a key past the end: smooth); on a
   * smooth stretch the curve is then drawn again from the new key.
   */
  addClipKey(id: string, at?: number) {
    return this.changeClip('Ajouter une clé', id, clip => {
      if (clip.keys.length >= ASSET_CLIP_KEYS) return `Au plus ${ASSET_CLIP_KEYS} clés par clip.`;
      const last = clipDuration(clip);
      const time = Math.round(Math.min(MODEL_LIMITS.clipSeconds, Math.max(0, at ?? last + 1)) * 100) / 100;
      if (clip.keys.some(key => Math.abs(key.at - time) < 0.005)) return `Une clé est déjà à ${time} s.`;
      const shares = clipShares(clip, time);
      const ease = clip.keys.find(item => item.at > time)?.ease ?? (time > last ? 'smooth' : undefined);
      const key = { at: time, shares: clip.parts.map(part => shares.get(part)!), ...(ease ? { ease } : {}) };
      return { ...clip, keys: [...clip.keys, key].sort((a, b) => a.at - b.at) };
    });
  }

  /**
   * Sets a key: its time (kept between its neighbours, the first stays at 0 s), the shares of
   * some parts (0..1, by part id) and its arrival (not on the first key). Steps sharing `key` are
   * one step of history (a slider).
   */
  setClipKey(id: string, index: number, patch: { at?: number; shares?: Readonly<Record<string, number>>; ease?: 'smooth' | 'linear' | 'snap' }, key?: string) {
    return this.changeClip('Régler une clé du clip', id, clip => {
      const current = clip.keys[index];
      if (!current) return clip;
      let at = current.at;
      if (patch.at !== undefined && index > 0) {
        const low = clip.keys[index - 1]!.at + 0.01;
        const high = Math.min(MODEL_LIMITS.clipSeconds, clip.keys[index + 1]?.at ?? Infinity) - (clip.keys[index + 1] ? 0.01 : 0);
        at = Math.round(Math.min(high, Math.max(low, patch.at)) * 100) / 100;
      }
      const shares = clip.parts.map((part, k) => {
        const value = patch.shares?.[part];
        return value === undefined ? current.shares[k]! : Math.round(Math.min(1, Math.max(0, value)) * 1000) / 1000;
      });
      const ease = index > 0 ? patch.ease ?? current.ease : undefined;
      return { ...clip, keys: clip.keys.map((item, k) => (k === index ? { at, shares, ...(ease && ease !== 'linear' ? { ease } : {}) } : item)) };
    }, key);
  }

  /** Removes a key (the first, at 0 s, stays; a clip keeps two keys). */
  removeClipKey(id: string, index: number) {
    return this.changeClip('Retirer une clé', id, clip => {
      if (index === 0) return 'La première clé (0 s) reste : c’est le départ du clip.';
      if (clip.keys.length <= 2) return 'Un clip garde au moins deux clés.';
      return { ...clip, keys: clip.keys.filter((_, k) => k !== index) };
    });
  }

  removeClip(id: string) {
    return this.setClips('Retirer le clip', this.asset.config.clips.filter(clip => clip.id !== id));
  }

  private setClips(label: string, clips: AssetClip[], key?: string) {
    return this.apply(label, asset => {
      const next = { ...asset, config: { ...asset.config, clips } };
      checkMeshAsset(next);
      return next;
    }, key);
  }

  /** The clip and the time last shown in the view (« Essayer », its strip, « Voir »), if any. */
  clipShown?: { id: string; time: number };

  /** Shows a clip at `time` seconds in the view (its parts' shares). Never saved, never in the history. */
  previewClip(id: string, time: number) {
    const clip = this.clip(id);
    if (!clip) return;
    this.clipShown = { id, time };
    for (const [part, share] of clipShares(clip, time)) {
      if (share === 0) this.preview.delete(part); else this.preview.set(part, share);
    }
    this.emit('preview');
  }

  /**
   * A part posed by hand in the view (Mouvement, docs/53 § 7.6 quater): `share` of its travel
   * (0..1). A part of a clip is posed in the key at the time the clip shows — a key is added there
   * when there is none, with the pose the clip shows — and the steps sharing `key` are one step of
   * history (a drag). A part in no clip is only tried (« Essayer »: the view, nothing written).
   * Returns 'key', 'try', or false when refused (a clip not shown, the key limit).
   */
  posePart(partId: string, share: number, key?: string): 'key' | 'try' | false {
    const part = this.asset.config.parts.find(item => item.id === partId);
    if (!part) return false;
    const value = Math.round(Math.min(1, Math.max(0, Number.isFinite(share) ? share : 0)) * 1000) / 1000;
    const clip = this.asset.config.clips.find(item => item.parts.includes(partId));
    if (!clip) {
      this.setPreview(partId, value);
      return 'try';
    }
    const shown = this.clipShown?.id === clip.id ? this.clipShown.time : undefined;
    if (shown === undefined) {
      this.report(`« ${partId} » est dans le clip « ${clip.id} » : montrez d’abord un instant du clip (sa frise, « Essayer » ou « Voir »), la pose y sera écrite.`);
      return false;
    }
    const time = Math.round(Math.min(MODEL_LIMITS.clipSeconds, Math.max(0, shown)) * 100) / 100;
    const index = clip.parts.indexOf(partId);
    const ok = this.changeClip('Poser une pièce', clip.id, current => {
      let keys = current.keys;
      let at = keys.findIndex(item => Math.abs(item.at - time) < 0.005);
      if (at < 0) {
        if (keys.length >= ASSET_CLIP_KEYS) return `Au plus ${ASSET_CLIP_KEYS} clés par clip : placez la tête de lecture sur une clé pour la poser.`;
        const shares = clipShares(current, time);
        const last = clipDuration(current);
        const ease = keys.find(item => item.at > time)?.ease ?? (time > last ? 'smooth' : undefined);
        keys = [...keys, { at: time, shares: current.parts.map(item => Math.round(shares.get(item)! * 1000) / 1000), ...(ease ? { ease } : {}) }].sort((a, b) => a.at - b.at);
        at = keys.findIndex(item => item.at === time);
      }
      return { ...current, keys: keys.map((item, k) => (k === at ? { ...item, shares: item.shares.map((old, p) => (p === index ? value : old)) } : item)) };
    }, key);
    if (!ok) return false;
    this.previewClip(clip.id, time);
    return 'key';
  }

  /**
   * Moves the pivot (origin) of a node without moving it on screen: to a side of its box, or to
   * the centre of the chosen faces or points (`'selection'`, Modélisation).
   */
  placePivot(nodeId: string | undefined, where: PivotPreset | 'selection') {
    const node = this.node(nodeId);
    if (!node) {
      this.report('Choisissez l’élément dont le pivot se déplace.');
      return false;
    }
    let point: Vec3 | undefined;
    if (where === 'selection') {
      const mesh = this.meshOf(node.id);
      const verts = mesh && this.selection.active === node.id ? this.targetVertices(mesh) : [];
      if (!mesh || !verts.length) {
        this.report('Pivot sur la sélection : choisissez des faces, arêtes ou points de cet élément (Modélisation).');
        return false;
      }
      point = this.pivotOf(mesh, verts);
    } else point = pivotPoint(this.asset, node.id, where);
    if (!point) {
      this.report('Cet élément n’a pas de géométrie pour placer un pivot.');
      return false;
    }
    const at = point;
    return this.apply('Placer le pivot', asset => setPivot(asset, node.id, at));
  }

  /**
   * Why the pivot of the active element cannot be moved with the view's « Pivot » tool
   * (undefined: it can). One element at a time, never locked nor a referenced asset.
   */
  pivotRefusal(): string | undefined {
    const node = this.node(this.selection.active);
    if (!node || this.selection.nodes.length !== 1) return 'Choisissez un seul élément : ses flèches déplacent son pivot.';
    if (node.locked) return `« ${node.label} » est verrouillé.`;
    if (node.asset) return 'Le pivot d’un asset référencé ne se déplace pas : groupez-le, puis placez le pivot du groupe.';
    return undefined;
  }

  /** World position of the active element's pivot (its origin), where the « Pivot » tool's arrows stand. */
  pivotCenter(): Vec3 | undefined {
    if (this.pivotRefusal()) return undefined;
    const world = worldMatrix(this.asset, this.selection.active!);
    return [world[12]!, world[13]!, world[14]!];
  }

  /**
   * Moves the active element's pivot by the world vector `delta` without moving the element on
   * screen (gizmo of the « Pivot » tool): a moving part then turns about the new point. Steps
   * sharing `key` are one step of history.
   */
  movePivot(delta: Vec3, key?: string) {
    const refusal = this.pivotRefusal();
    if (refusal) { this.report(refusal); return false; }
    const id = this.selection.active!;
    return this.apply('Déplacer le pivot', asset => setPivot(asset, id, toNodeSpace(asset, id, delta)), key);
  }

  /** Shows a whole pose in the view: the share of each part named. Never saved, never in the history. */
  previewPose(shares: ReadonlyMap<string, number>) {
    this.clipShown = undefined;
    for (const [part, share] of shares) this.preview.set(part, share);
    this.emit('preview');
  }

  /** Every part back to its modelled pose in the view (« Tout au repos »); never saved. */
  restAll() {
    this.clipShown = undefined;
    this.preview.clear();
    this.emit('preview');
  }

  /** Shows a part at a share of its travel (0: rest) in the view. Never saved, never in the history. */
  setPreview(id: string, share: number) {
    if (this.clipShown && this.clip(this.clipShown.id)?.parts.includes(id)) this.clipShown = undefined;
    // At its modelled pose (0 without a `min`, lot AR-4) the part needs no pose of its own.
    const part = this.asset.config.parts.find(item => item.id === id);
    if (share === (part ? modelledShare(part) : 0)) this.preview.delete(id); else this.preview.set(id, Math.max(-1, Math.min(1, share)));
    this.emit('preview');
  }

  protect(on: boolean) {
    const { id, faces } = this.needFacesSafe() ?? {};
    if (!id || !faces) return false;
    return this.apply(on ? 'Protéger des faces' : 'Retirer la protection', asset => ({
      asset: setProtected(asset, id, faces, on),
      message: on ? `${faces.length} face(s) protégée(s) : aucune optimisation ne les retirera.` : `${faces.length} face(s) libérée(s).`,
    }));
  }

  /** Centre of the selected faces in world space (focus of the view). */
  focusPoint(): Vec3 | undefined {
    const mesh = this.activeMesh;
    const id = this.selection.active;
    if (!mesh || !id || !this.selection.faces.length) return undefined;
    const faces = new Map(mesh.faces.map(face => [face.id, face]));
    const centres = this.selection.faces.map(face => faceCenter(mesh, faces.get(face)!));
    return centres.reduce((sum, c) => [sum[0] + c[0] / centres.length, sum[1] + c[1] / centres.length, sum[2] + c[2] / centres.length], [0, 0, 0] as Vec3);
  }
}
