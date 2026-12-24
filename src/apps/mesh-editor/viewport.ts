import { Matrix4, Plane, Vector2, Vector3, type WebGLRenderer } from 'three';
import type { ParticleJet } from '../../content/particles';
import { ParticleLot } from '../../rendering/particles/lot';
import { AssetViewportScene, jointPoint, type DisplayMode, type JointGizmo, type PivotView, type ViewPreset } from '../../rendering/mesh-asset/viewport-scene';
import { nodesBounds } from '../../content/mesh-asset-edit';
import { cross, edgeEnds, edgeKey, faceCenter, faceNormal, shownMesh, sub, type EditableMesh, type Vec3 } from '../../geometry/mesh';
import { edgeRingSides, edgesOfFaces, knifeSegments, loopCutMirror, loopCutShares, LOOP_CUT_MOST, mirroredShares, slideEdges, type CutPlane } from '../../geometry/edges';
import { invert, multiply, transformPoint } from '../../geometry/matrix';
import { localMatrix, subtree, worldMatrix } from '../../content/mesh-asset';
import { localBounds, partAmount, partOfNode, posedMatrices } from '../../content/mesh-asset-parts';
import { mirroredCuts, type MeshEditorModel } from './model';
import { mountViewTools, type ToolDrag } from './view-tools';
import { mountCameraBar } from '../editor-camera-bar';
import { editPivotShown } from '../edit-pivot-pref';
import { PictureCache } from './pictures';

/** What the view borrows from the Studio: the room's renderer and canvas (no second WebGL context). */
export interface ViewLease {
  readonly renderer: WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  release(): void;
}

/**
 * The view of the Meshs atelier (docs/53 § 11): the Studio's canvas moved into the atelier while
 * it is open, a scene of its own, drawn only when something changed — at most 30 images per
 * second while the author drags, none at rest (docs/03). The room keeps its state: its session is
 * suspended, not closed, and gets its canvas back on « Fermer ».
 *
 * Mouse: left button on empty space turns around the asset, Maj + left draws a selection box,
 * middle button held turns too (in every tool), right button pans (Maj + right: on the ground, height locked), the wheel zooms. A click selects (Maj / Ctrl add); dragging a
 * selected element moves it (Assemblage, Alt: vertically) or pushes its faces (Modélisation).
 * The tools of the room editor are there too (docs/53 § 5.3): the palette « Vue, Sélection,
 * Déplacer, Tourner, Échelle » with the rooms' gizmo, the navigation cube with its zoom and height
 * sliders, and the pivot of the camera shown while it moves.
 */
export function mountViewport(host: HTMLElement, model: MeshEditorModel, lend: () => ViewLease | undefined) {
  const scene = new AssetViewportScene();
  /** Panels' pictures at the game's size (lot MR-6): a new one redraws the view. */
  const pictures = new PictureCache(() => { scene.setPictures(pictures.provider(model.asset, model.resolve), true); invalidate(true); });
  const layer = document.createElement('div');
  layer.className = 'mesh-view-input';
  layer.tabIndex = 0;
  layer.setAttribute('role', 'application');
  layer.setAttribute('aria-label', 'Vue 3D de l’asset : clic pour choisir, clic molette maintenu pour tourner, clic droit pour glisser la vue, molette pour zoomer');
  layer.dataset.meshView = '';
  const box = document.createElement('div');
  box.className = 'mesh-select-box';
  box.hidden = true;
  /** The knife's line while it is drawn. */
  const blade = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  blade.classList.add('mesh-knife-line');
  blade.dataset.meshKnifeLine = '';
  blade.style.display = 'none';
  const bladeLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  /** Where an end of the line snapped (a vertex, the middle of an edge). */
  const bladeStart = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  const bladeEnd = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  bladeStart.dataset.meshKnifeSnapStart = '';
  bladeEnd.dataset.meshKnifeSnapEnd = '';
  for (const mark of [bladeStart, bladeEnd]) mark.setAttribute('r', '5');
  bladeLine.style.display = 'none';
  /** « Coupe en boucle »: the loop the click would make, across the ring under the pointer. */
  const loopLine = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  loopLine.dataset.meshLoopPreview = '';
  loopLine.style.display = 'none';
  /** The knife's line of several segments, point by point (its last segment follows the pointer). */
  const pathLine = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  pathLine.dataset.meshKnifePath = '';
  pathLine.style.display = 'none';
  /** Symétrie (X, Y or Z): the cut the knife's line also makes across the plane, while it is drawn. */
  const mirrorCut = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  mirrorCut.dataset.meshKnifeMirror = '';
  mirrorCut.style.display = 'none';
  blade.append(bladeLine, bladeStart, bladeEnd, loopLine, pathLine, mirrorCut);
  /** « Sélection au cercle » (C, docs/106): the circle under the pointer; the wheel sets its radius. */
  const circle = document.createElement('div');
  circle.className = 'mesh-select-circle';
  circle.dataset.meshCircle = '';
  circle.hidden = true;
  let circleRadius = 30;
  host.append(layer, box, circle, blade);
  const tools = mountViewTools(model, scene, () => invalidate());
  host.append(tools.palette);
  tools.onTool(tool => {
    host.dataset.meshTool = tool;
    if (tool !== 'knife') { showSnaps(undefined, undefined); dropPath(); }
    if (tool !== 'loopcut') showLoop(undefined);
    if (tool !== 'circle') circle.hidden = true;
  });
  host.dataset.meshTool = tools.tool;
  /** The rooms' navigation cube, zoom and height, driving this view's orbit camera. */
  const limits = { minPitch: -1.55, maxPitch: 1.55, minDistance: 0.03, maxDistance: 150 } as const;
  const cameraBar = mountCameraBar(host, {
    orbit: () => ({ yaw: scene.yaw, pitch: scene.pitch, distance: scene.distance }),
    setOrbit(patch) {
      if (patch.yaw !== undefined) scene.yaw = patch.yaw;
      if (patch.pitch !== undefined) scene.pitch = Math.max(limits.minPitch, Math.min(limits.maxPitch, patch.pitch));
      if (patch.distance !== undefined) scene.distance = Math.max(limits.minDistance, Math.min(limits.maxDistance, patch.distance));
      moved();
    },
    focusPoint: () => [scene.target.x, scene.target.y, scene.target.z],
    focus(point) {
      scene.target.set(...point);
      moved();
    },
    preset(view) {
      scene.view(view === 'plan' ? 'top' : view as ViewPreset);
      if (!synced) sync();
      scene.frame();
      invalidate();
    },
    bounds() {
      const box = nodesBounds(model.asset, model.asset.nodes.filter(node => !node.parent).map(node => node.id));
      const radius = box ? Math.max(0.05, Math.hypot(...box.max.map((value, k) => value - box.min[k]!)) / 2) : 1;
      return { zoom: { min: Math.max(limits.minDistance, radius * 0.3), max: Math.min(limits.maxDistance, Math.max(2, radius * 12)) }, height: Math.max(0.5, (box?.max[1] ?? 1) * 1.2) };
    },
    limits,
  }, {
    faces: [
      { view: 'plan', name: 'Vue de dessus', label: 'Dessus' },
      { view: 'front', name: 'Vue de face', label: 'Face' },
      { view: 'right', name: 'Vue de droite', label: 'Droite' },
      { view: 'back', name: 'Vue arrière', label: 'Arrière' },
      { view: 'left', name: 'Vue de gauche', label: 'Gauche' },
    ],
    bottom: { view: 'bottom', name: 'Vue de dessous', label: 'Dessous' },
    heightName: 'du sol au haut de l’asset',
    heightStep: 0.01,
  });

  /** The camera moved (cube, sliders, wheel): its pivot shows for a moment, then the image rests. */
  let pivotTimer: ReturnType<typeof setTimeout> | undefined;
  function moved() {
    if (!drag) showLoop(undefined);
    abandonPath();
    if (editPivotShown() || pivotTimer) {
      scene.showPivot(editPivotShown());
      clearTimeout(pivotTimer);
      pivotTimer = setTimeout(() => {
        pivotTimer = undefined;
        if (scene.showPivot(false)) invalidate();
      }, 600);
    }
    invalidate();
  }

  let lease: ViewLease | undefined;
  let home: { parent: ParentNode; next: ChildNode | null; style: string } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = 0;
  let synced = false;
  let disposed = false;
  let interacting = false;
  let snap = 0;

  function attach() {
    if (lease) return true;
    lease = lend();
    if (!lease) return false;
    const { canvas } = lease;
    home = { parent: canvas.parentNode!, next: canvas.nextSibling, style: canvas.style.cssText };
    canvas.style.cssText = '';
    host.prepend(canvas);
    return true;
  }

  function detach() {
    if (timer) clearTimeout(timer);
    clearTimeout(pivotTimer);
    scene.showPivot(false);
    timer = undefined;
    delete host.dataset.meshPending;
    if (!lease) return;
    const { canvas } = lease;
    // The canvas goes back where the room had it, unless the room moved on (a new session took it).
    if (home && canvas.parentNode === host && (home.parent as Node).isConnected) {
      home.parent.insertBefore(canvas, home.next && home.next.parentNode === home.parent ? home.next : null);
      canvas.style.cssText = home.style;
    }
    const current = lease;
    lease = undefined;
    home = undefined;
    current.release();
  }

  const size = () => ({ width: Math.max(1, host.clientWidth), height: Math.max(1, host.clientHeight) });

  function draw() {
    timer = undefined;
    delete host.dataset.meshPending;
    if (disposed || !lease || host.hidden || !host.isConnected) return;
    if (!synced) sync();
    const { width, height } = size();
    // Read by the browser tests: the tool shown and the handle under the pointer (as in the rooms).
    host.dataset.meshGizmo = scene.gizmo.mode ? `${scene.gizmo.mode}${tools.hot ? `:${tools.hot}` : ''}` : 'off';
    playParticles();
    scene.render(lease.renderer, width, height);
    last = performance.now();
    host.dataset.meshFrames = String(scene.measured.frames);
    host.dataset.meshCalls = String(scene.measured.calls);
    host.dataset.meshTriangles = String(scene.measured.triangles);
    stats?.(scene.measured);
  }

  /** What comes out of the asset while « Mouvement » is open (docs/175): the same drawing as in the game. */
  let jets: readonly ParticleJet[] = [];
  let lot: ParticleLot | undefined;
  function playParticles() {
    if (!jets.length && !lot?.drawn) return;
    lot ??= new ParticleLot(scene.scene);
    const { asset } = model;
    const box = nodesBounds(asset, asset.nodes.filter(node => node.parent === undefined).map(node => node.id), true);
    const size = [0, 1, 2].map(k => (box ? box.max[k]! - box.min[k]! : 1)) as Vec3;
    const frame = new Matrix4().makeTranslation(...[0, 1, 2].map(k => (box ? (box.max[k]! + box.min[k]!) / 2 : 0)) as Vec3);
    lot.update(performance.now() / 1000, jets.length ? [{ id: asset.id, jets, size, frame, flow: () => 1 }] : [], scene.camera, 1, true);
    host.dataset.meshParticlesDrawn = String(lot.drawn);
    // They move: the next image follows this one.
    if (jets.length) setTimeout(() => invalidate());
  }

  /**
   * Asks for one image: at rest it comes after 50 ms (20 FPS), during a gesture after 33 ms
   * (the 30 FPS cap of docs/03). Asking again before it is drawn costs nothing.
   */
  function invalidate(content = false) {
    if (content) synced = false;
    if (timer || disposed) return;
    const period = interacting ? 1000 / 30 : 1000 / 20;
    // Visible to tests and diagnostics: an image is due (none is, at rest).
    host.dataset.meshPending = 'true';
    timer = setTimeout(draw, Math.max(0, period - (performance.now() - last)));
  }

  /** The edge lit under the pointer in edge mode (`node:key`, '' for none). */
  let hoveredEdge = '';
  /**
   * Liaisons in the view (lot AR-4, docs/105): each part's frame at its 0 (its carrier as posed),
   * its ends, where it stands now, and a circle sized to what it carries.
   */
  function jointViews(pose: ReadonlyMap<string, number[]> | undefined): PivotView[] {
    const { asset, selection } = model;
    return asset.config.parts.flatMap(part => {
      const node = asset.nodes.find(item => item.id === part.node);
      if (!node) return [];
      const parent = node.parent === undefined ? undefined : pose?.get(node.parent) ?? worldMatrix(asset, node.parent);
      const frame = parent ? multiply(parent, localMatrix(node)) : localMatrix(node);
      const box = localBounds(asset, node.id);
      const extent = box ? Math.max(...box.max.map((value, k) => Math.max(Math.abs(value), Math.abs(box.min[k]!)))) : 0.2;
      const share = model.preview.get(part.id);
      return [{
        node: part.node, axis: part.axis, kind: part.kind, travel: part.travel, active: part.node === selection.active,
        id: part.id, ...(part.min === undefined ? {} : { min: part.min }), amount: share === undefined ? 0 : partAmount(part, share), frame,
        radius: Math.min(1.5, Math.max(0.03, extent * 0.45)),
        ...(box ? { centre: box.min.map((value, k) => (value + box.max[k]!) / 2) } : {}),
      }];
    });
  }

  function sync() {
    const { selection } = model;
    // Assemblage and Collisions choose whole elements: no face, edge or point lit.
    const nodesOnly = model.mode === 'assemble' || model.mode === 'game';
    const pose = model.preview.size ? posedMatrices(model.asset, model.preview) : undefined;
    const seams = model.shownSeams();
    // Diagnostic for tests: the seams drawn (« UV (option) »).
    if (seams) host.dataset.meshSeams = String(seams.size); else delete host.dataset.meshSeams;
    scene.setPictures(pictures.provider(model.asset, model.resolve));
    scene.sync(model.asset, {
      nodes: new Set(selection.nodes), ...(selection.active ? { active: selection.active } : {}),
      faces: new Set(nodesOnly ? [] : selection.faces), vertices: new Set(nodesOnly ? [] : selection.vertices),
      edges: new Set(nodesOnly ? [] : model.edges),
      showVertices: (model.mode === 'model' || model.mode === 'paint') && model.element === 'vertex',
      ...(seams ? { seams } : {}),
      showEdges: model.mode === 'model' || (model.mode === 'paint' && model.element !== 'face'),
      // Moving parts (M10): their pivots, circles and segments (lot AR-4) in Assemblage and
      // Mouvement, and the « Essayer » pose.
      ...(pose ? { pose } : {}),
      ...((model.mode === 'configure' || model.mode === 'assemble') && model.asset.config.parts.length ? { pivots: jointViews(pose) } : {}),
      hiddenFaces: model.hiddenFaces,
      boxesAway: model.mode !== 'game',
    }, model.resolve);
    // Diagnostic for tests (lot AR-4): where each joint's handle is on screen (local px).
    if (scene.joints.length) {
      const view = size();
      host.dataset.meshJoints = scene.joints.map(joint => {
        const at = scene.screenOf(jointPoint(joint, joint.amount), view);
        return `${joint.id}:${Math.round(at.x)},${Math.round(at.y)}`;
      }).join(';');
    } else delete host.dataset.meshJoints;
    const hidden = model.hiddenCount();
    if (hidden) host.dataset.meshHiddenFaces = String(hidden); else delete host.dataset.meshHiddenFaces;
    host.dataset.meshPosed = String(model.preview.size > 0);
    // Diagnostic for tests: the collision boxes drawn (none out of « Collisions », but a chosen one).
    host.dataset.meshBoxes = String(scene.shownBoxes);
    synced = true;
    // The lit edge may have moved or gone: lit again by the next pointer move.
    hoveredEdge = '';
    scene.hoverEdge(undefined);
    delete host.dataset.meshHoverEdge;
    // The loop shown stays while the document is the same (a setting changed, a selection).
    if (drag?.kind !== 'loopcut' && loop && loop.asset !== model.asset) showLoop(undefined);
    tools.update();
  }

  const ndc = (x: number, y: number) => {
    const rect = layer.getBoundingClientRect();
    return new Vector2(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2);
  };
  const local = (x: number, y: number) => {
    const rect = layer.getBoundingClientRect();
    return { x: x - rect.left, y: y - rect.top };
  };

  /**
   * Element under the pointer: node, face, the nearest vertex of that face (≤ 14 px) and the
   * nearest edge of that face (≤ 12 px from the segment on screen; else the nearest one, so that a
   * click inside a face still names one of its edges).
   */
  function hit(x: number, y: number) {
    if (!synced) sync();
    const found = scene.pick(ndc(x, y));
    if (!found) return undefined;
    const point = local(x, y);
    let vertex: number | undefined;
    let edge: number | undefined;
    let edgeNear = false;
    const mesh = model.meshOf(found.node);
    if (mesh && found.face !== undefined) {
      const face = mesh.faces.find(item => item.id === found.face);
      const verts = face?.verts ?? [];
      const view = size();
      const screen = verts.map(v => scene.project(found.node, [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!], view));
      let best = 14;
      screen.forEach((p, i) => {
        const d = Math.hypot(p.x - point.x, p.y - point.y);
        if (d < best) { best = d; vertex = verts[i]; }
      });
      let nearest = Infinity;
      screen.forEach((p, i) => {
        const q = screen[(i + 1) % screen.length]!;
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const t = Math.max(0, Math.min(1, ((point.x - p.x) * dx + (point.y - p.y) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
        const d = Math.hypot(p.x + dx * t - point.x, p.y + dy * t - point.y);
        if (d < nearest) { nearest = d; edge = edgeKey(verts[i]!, verts[(i + 1) % verts.length]!); }
      });
      edgeNear = nearest <= 12;
    }
    return { ...found, vertex, edge, edgeNear };
  }

  /**
   * Where a click of « Pivot » puts the pivot, in the asset's space at rest: the corner under the
   * pointer (14 px) unless `exact`, else the point hit. A posed part is taken back to its rest.
   */
  function pivotPoint(found: NonNullable<ReturnType<typeof hit>>, exact: boolean): Vec3 {
    const mesh = model.meshOf(found.node);
    const rest = worldMatrix(model.asset, found.node);
    if (mesh && found.vertex !== undefined && !exact) {
      const v = found.vertex;
      return transformPoint(rest, [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!]);
    }
    return transformPoint(rest, scene.toNodeSpace(found.node, found.point));
  }

  /** The top-level node to select for a hit (a click on a group's child selects the group in Assemblage). */
  function selectable(id: string) {
    if (model.mode !== 'assemble') return id;
    let node = model.node(id);
    while (node?.parent) {
      const parent = model.node(node.parent);
      if (!parent || model.selection.nodes.includes(id)) break;
      node = parent;
    }
    return node?.id ?? id;
  }

  /** A click chooses edges: in Modélisation, and where seams are cut (« UV (option) »). */
  const edgesChosen = () => model.element === 'edge' && (model.mode === 'model' || model.uvOpen);

  /** In edge mode, the edge a click would choose is lit (preselection); `x` undefined: none. */
  function hoverEdge(x?: number, y?: number) {
    const on = x !== undefined && y !== undefined && edgesChosen() && tools.tool !== 'view' && !tools.hot;
    const found = on ? hit(x, y) : undefined;
    const mesh = found?.edgeNear && found.edge !== undefined ? model.meshOf(found.node) : undefined;
    const key = mesh ? `${found!.node}:${found!.edge}` : '';
    if (key === hoveredEdge) return;
    hoveredEdge = key;
    if (mesh) {
      const matrix = worldMatrix(model.asset, found!.node);
      const ends = edgeEnds(found!.edge!).map(v => transformPoint(matrix, [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!])) as [Vec3, Vec3];
      scene.hoverEdge(ends);
    } else scene.hoverEdge(undefined);
    if (key) host.dataset.meshHoverEdge = key; else delete host.dataset.meshHoverEdge;
    invalidate();
  }

  function click(x: number, y: number, add: boolean, alt = false, ring = false) {
    const found = hit(x, y);
    if (model.mode === 'paint' && tools.tool === 'pipette') {
      if (found?.face === undefined) return;
      model.pick(found.node, found.face, model.element === 'vertex' ? found.vertex : undefined);
      tools.afterPipette();
      return;
    }
    if (model.mode === 'paint' && tools.tool === 'fill') {
      if (found?.face !== undefined) model.fillAt(found.node, found.face);
      return;
    }
    // « Pivot » (lot AR-6): a click on the asset puts the chosen element's pivot there, on a
    // corner when one is near (Alt: the point itself).
    if (tools.tool === 'pivot' && found && !add && !model.pivotRefusal()) {
      model.pivotAt(pivotPoint(found, alt));
      return;
    }
    if (!found) {
      if (!add) model.select([]);
      return;
    }
    // Mouvement: a click chooses the joint the element moves with (Alt: the element itself).
    if (model.mode === 'configure' && !alt) {
      model.select([model.jointOf(found.node)], add);
      return;
    }
    if (model.mode === 'assemble' || model.mode === 'game' || model.mode === 'configure' && !model.selection.active || found.face === undefined || !model.meshOf(found.node)) {
      model.select([selectable(found.node)], add);
      return;
    }
    if (model.element === 'vertex') {
      if (found.vertex === undefined) { model.select([found.node], add && model.selection.active === found.node); return; }
      model.selectElements(found.node, [], [found.vertex], add);
    } else if (model.element === 'edge') {
      if (found.edge === undefined) { model.select([found.node], add && model.selection.active === found.node); return; }
      // Alt: the loop through the edge; Ctrl + Alt: its ring.
      if (alt) {
        if (model.selection.active !== found.node) model.select([found.node]);
        model.selectLoop(ring ? 'ring' : 'loop', found.edge, add);
        return;
      }
      model.selectElements(found.node, [], [], add, [found.edge]);
    } else model.selectElements(found.node, [found.face], [], add);
  }

  /** Rectangle selection: nodes (Assemblage) or visible faces / vertices of the active mesh. */
  function rectangle(a: { x: number; y: number }, b: { x: number; y: number }, add: boolean) {
    const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
    const [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
    area(p => !p.behind && p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1, add ? 'add' : 'replace');
  }

  /** The circle at local (x, y): what it covers is added to the choice (`remove`: taken out). */
  function circleAt(x: number, y: number, remove: boolean) {
    const r2 = circleRadius * circleRadius;
    area(p => !p.behind && (p.x - x) ** 2 + (p.y - y) ** 2 <= r2, remove ? 'remove' : 'add', true);
  }

  /**
   * What `inside` takes on the screen: nodes (Assemblage), or the seen faces, edges or points of the
   * active mesh; `how` replaces the choice, adds to it or takes out of it. `elementsOnly`: never
   * nodes (the circle works on the active mesh).
   */
  function area(inside: (p: { x: number; y: number; behind: boolean }) => boolean, how: 'replace' | 'add' | 'remove', elementsOnly = false) {
    const merge = (current: readonly number[], found: readonly number[]) => how === 'replace' ? [...found]
      : how === 'add' ? [...new Set([...current, ...found])] : (() => { const out = new Set(found); return current.filter(item => !out.has(item)); })();
    const view = size();
    const active = model.selection.active;
    const whole = active ? model.meshOf(active) : undefined;
    // Hidden faces (« Cacher ») are not chosen: the rectangle works on what the view shows.
    const mesh = whole && active ? shownMesh(whole, model.hiddenFaces.get(active)) : undefined;
    if (model.mode === 'assemble' || model.mode === 'game' || !active || !mesh) {
      if (elementsOnly) return;
      const ids = model.asset.nodes.filter(node => !node.parent && !node.hidden).filter(node => {
        const bounds = nodesBounds(model.asset, [node.id]);
        if (!bounds) return false;
        const centre = transformPoint(invert(worldMatrix(model.asset, node.id)), bounds.min.map((value, k) => (value + bounds.max[k]!) / 2) as Vec3);
        return inside(scene.project(node.id, centre, view));
      }).map(node => node.id);
      model.select(ids, how === 'add');
      return;
    }
    if (model.element === 'vertex') {
      const used = new Set(mesh.faces.flatMap(face => face.verts));
      const vertices = [...used].filter(v => {
        const p = [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!];
        return inside(scene.project(active, p, view)) && scene.visible(active, p, view);
      });
      model.selectElements(active, [], merge(model.selection.vertices, vertices), false);
      return;
    }
    if (model.element === 'edge') {
      // An edge whose two ends are inside and seen.
      const seen = new Map<number, boolean>();
      const ok = (v: number) => {
        let value = seen.get(v);
        if (value === undefined) {
          const p = [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!];
          value = inside(scene.project(active, p, view)) && scene.visible(active, p, view);
          seen.set(v, value);
        }
        return value;
      };
      const edges = edgesOfFaces(mesh, mesh.faces.map(face => face.id)).filter(key => edgeEnds(key).every(ok));
      model.selectElements(active, [], [], false, merge(model.edges, edges));
      return;
    }
    const faces = mesh.faces.filter(face => {
      const centre = faceCenter(mesh, face);
      const normal = faceNormal(mesh, face);
      // Slightly off the face, so that the face itself does not hide its own centre.
      const probe = [centre[0] + normal[0] * 1e-3, centre[1] + normal[1] * 1e-3, centre[2] + normal[2] * 1e-3];
      return inside(scene.project(active, centre, view)) && scene.visible(active, probe, view);
    }).map(face => face.id);
    model.selectElements(active, merge(model.selection.faces, faces), [], false);
  }

  // ——— Pointer ———
  type Drag = { kind: 'orbit' | 'pan' | 'box' | 'circle' | 'move' | 'push' | 'tool' | 'brush' | 'knife' | 'loopcut' | 'pose' | 'slide' | 'joint' | 'take' | 'follow' | 'still'; total?: Vector3; joint?: JointGizmo; x: number; y: number; moved: boolean; add: boolean; middle?: boolean; part?: string; base?: number; along?: Vector2; perPixel?: number; start?: Snap; plane?: Plane; from?: Vector3; key: string; ground?: boolean; normal?: Vec3; screen?: Vector2; tool?: ToolDrag };
  let drag: Drag | undefined;
  /**
   * Maj + D, Ctrl + V (docs/106 § MESHS-5): the copy follows the pointer in the plane facing the
   * view, by steps of 1 cm (Ctrl: free) ; a click drops it, Échap or the right button leaves it
   * where it was made.
   */
  let grab: { plane: Plane; from?: Vector3; key: string; total: Vector3 } | undefined;
  let pointer: { x: number; y: number } | undefined;
  function grabTo(x: number, y: number, free: boolean) {
    if (grab) follow(grab, x, y, free);
  }
  /** The selection follows the pointer in `held.plane`, by steps of 1 cm (`free`: none). */
  function follow(held: { plane: Plane; from?: Vector3; key: string; total: Vector3 }, x: number, y: number, free: boolean) {
    const point = scene.ray(ndc(x, y)).intersectPlane(held.plane, new Vector3());
    if (!point) return;
    if (!held.from) { held.from = point; return; }
    const wanted = point.clone().sub(held.from);
    const step = free ? 0 : 0.01;
    const target = wanted.toArray().map(value => (step ? Math.round(value / step) * step : value));
    const delta = target.map((value, k) => value - held.total.getComponent(k)) as Vec3;
    if (delta.every(value => Math.abs(value) < 1e-9)) return;
    if (model.moveSelection(delta, held.key)) held.total.add(new Vector3(...delta));
  }
  function endGrab(keep: boolean) {
    if (!grab) return false;
    const current = grab;
    grab = undefined;
    delete host.dataset.meshGrab;
    if (!keep && current.total.lengthSq() > 0) model.moveSelection(current.total.clone().negate().toArray() as Vec3, current.key);
    model.seal();
    model.report(keep ? 'Copie posée.' : 'Copie laissée à sa place (Ctrl + Z pour la retirer).');
    invalidate();
    return true;
  }
  /** One touch of the brush under the pointer (a stroke shares one step of history). */
  function brushAt(x: number, y: number, key: string) {
    const found = hit(x, y);
    if (!found || found.face === undefined || !model.meshOf(found.node)) return;
    // The point touched (the view's root is the asset's space): the brush radius counts from it.
    model.brush(found.node, found.face, found.vertex, key, [found.point.x, found.point.y, found.point.z]);
  }

  type Snap = { x: number; y: number; kind?: 'vertex' | 'middle' | 'edge' };
  /** Snapping reach of the knife's ends, in pixels. */
  const SNAP = 10;
  /**
   * Reach of the snap onto any point of an edge: shorter than to a vertex or a middle (which win
   * anyway), so that coming to a corner along its edges still finds the corner (10 / √2 > 6).
   */
  const EDGE_SNAP = 6;
  /**
   * An end of the knife's line (local pixels): on the nearest seen vertex or middle of an edge of
   * the active mesh within `SNAP` pixels, else on the nearest seen point of an edge within
   * `EDGE_SNAP`, so that a cut goes exactly through it; `free` (Ctrl): as is. Hidden faces
   * (« Cacher ») give nothing to snap to.
   */
  function snapAt(x: number, y: number, free: boolean): Snap {
    const active = model.selection.active;
    const whole = active ? model.meshOf(active) : undefined;
    if (free || !active || !whole) return { x, y };
    const mesh = shownMesh(whole, model.hiddenFaces.get(active));
    const view = size();
    const near: { x: number; y: number; d: number; point: Vec3; kind: 'vertex' | 'middle' | 'edge' }[] = [];
    const consider = (point: Vec3, kind: 'vertex' | 'middle') => {
      const p = scene.project(active, point, view);
      if (p.behind) return;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d <= SNAP) near.push({ x: p.x, y: p.y, d, point, kind });
    };
    const at = (v: number): Vec3 => [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!];
    for (const v of new Set(mesh.faces.flatMap(face => face.verts))) consider(at(v), 'vertex');
    for (const key of edgesOfFaces(mesh, mesh.faces.map(face => face.id))) {
      const [a, b] = edgeEnds(key).map(at) as [Vec3, Vec3];
      consider([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], 'middle');
      // The nearest point of the edge on the screen (t along the drawn segment; its 3D point,
      // for the visibility test only, is taken at the same t).
      const pa = scene.project(active, a, view);
      const pb = scene.project(active, b, view);
      if (pa.behind || pb.behind) continue;
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const t = Math.max(0, Math.min(1, ((x - pa.x) * dx + (y - pa.y) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
      const sx = pa.x + dx * t;
      const sy = pa.y + dy * t;
      const d = Math.hypot(sx - x, sy - y);
      if (d <= EDGE_SNAP) near.push({ x: sx, y: sy, d, point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], kind: 'edge' });
    }
    // A vertex first, then a middle, then a point of an edge; the nearest seen of its kind.
    const rank = { vertex: 0, middle: 1, edge: 2 } as const;
    near.sort((p, q) => rank[p.kind] - rank[q.kind] || p.d - q.d);
    const found = near.find(item => scene.visible(active, item.point, view));
    return found ? { x: found.x, y: found.y, kind: found.kind } : { x, y };
  }

  /** Angle steps of the knife's line with Maj held (docs/53 § 7.3 ter), in degrees. */
  const KNIFE_ANGLE = 15;
  /**
   * The point `to` brought onto the nearest direction from `from` by steps of `KNIFE_ANGLE`
   * degrees on the screen (its length along that direction kept). The angle is noted on the view.
   */
  function constrained(from: { x: number; y: number }, to: { x: number; y: number }): Snap {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const step = (KNIFE_ANGLE * Math.PI) / 180;
    const angle = Math.round(Math.atan2(dy, dx) / step) * step;
    const along = dx * Math.cos(angle) + dy * Math.sin(angle);
    host.dataset.meshKnifeAngle = String(((Math.round((-angle * 180) / Math.PI) % 360) + 360) % 360);
    return { x: from.x + Math.cos(angle) * along, y: from.y + Math.sin(angle) * along };
  }
  /** An end of the knife's line: constrained from `from` with Maj, else snapped (Ctrl: free). */
  function knifeEnd(from: { x: number; y: number } | undefined, event: { clientX: number; clientY: number; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }): Snap {
    const here = local(event.clientX, event.clientY);
    if (from && event.shiftKey) return constrained(from, here);
    delete host.dataset.meshKnifeAngle;
    return snapAt(here.x, here.y, event.ctrlKey || event.metaKey);
  }

  /** Shows the knife's snap marks (`end` only while hovering). */
  function showSnaps(start: Snap | undefined, end: Snap | undefined) {
    for (const [mark, snap] of [[bladeStart, start], [bladeEnd, end]] as const) {
      mark.style.display = snap?.kind ? '' : 'none';
      if (snap?.kind) {
        mark.setAttribute('cx', String(snap.x));
        mark.setAttribute('cy', String(snap.y));
        mark.dataset.kind = snap.kind;
      }
    }
    const kind = end?.kind ?? start?.kind;
    if (kind) host.dataset.meshKnifeSnap = kind; else delete host.dataset.meshKnifeSnap;
    blade.style.display = start?.kind || end?.kind || bladeLine.style.display !== 'none' ? '' : 'none';
  }

  /**
   * The knife's cut (docs/53 § 7.3 ter): the plane through the eye and the drawn line, in the active
   * mesh's own space; a face is cut where both ends of its cut fall between the line's ends (Alt:
   * the line prolonged) and, without « Rayons X », are seen.
   */
  function knife(a: { x: number; y: number }, b: { x: number; y: number }, whole: boolean) {
    const cut = cutOf(a, b, whole);
    if (cut) model.knife(cut.plane, cut.keep);
  }

  /**
   * Symétrie X (docs/53 § 7.3 quinquies): the edges the drawn segments would also make across the
   * element's X = 0, drawn over the view while the line is drawn (none: hidden). The same planes,
   * bounds and faces as the cut itself (`mirroredCuts`, `knifeFaces`, `knifeSegments`).
   */
  function showMirrorCut(segments: readonly (readonly [{ x: number; y: number }, { x: number; y: number }, boolean])[] | undefined) {
    const active = model.selection.active;
    const mesh = active ? model.meshOf(active) : undefined;
    const cuts = segments && model.modelMirror && active && mesh ? segments.flatMap(([a, b, whole]) => {
      const cut = Math.hypot(b.x - a.x, b.y - a.y) >= 3 ? cutOf(a, b, whole, true) : undefined;
      return cut ? [cut] : [];
    }) : [];
    const faces = model.knifeFaces();
    const view = size();
    const drawn: string[] = [];
    if (active && mesh) {
      for (const cut of mirroredCuts(cuts, model.mirrorAxis)) {
        let made: ReturnType<typeof knifeSegments> = [];
        try { made = knifeSegments(mesh, cut.plane, { ...(faces ? { faces } : {}), ...(cut.keep ? { keep: cut.keep } : {}) }); } catch { made = []; }
        for (const [p, q] of made) {
          const a = scene.project(active, p, view);
          const b = scene.project(active, q, view);
          if (!a.behind && !b.behind) drawn.push(`M${a.x.toFixed(1)},${a.y.toFixed(1)}L${b.x.toFixed(1)},${b.y.toFixed(1)}`);
        }
      }
    }
    if (drawn.length) {
      mirrorCut.setAttribute('d', drawn.join(''));
      mirrorCut.style.display = '';
      host.dataset.meshKnifeMirror = String(drawn.length);
    } else {
      mirrorCut.style.display = 'none';
      delete host.dataset.meshKnifeMirror;
    }
  }

  /** The plane and the bound of a cut between two points of the view, in the active mesh's space. */
  function cutOf(a: { x: number; y: number }, b: { x: number; y: number }, whole: boolean, quiet = false) {
    const active = model.selection.active;
    const matrix = active ? scene.matrixOf(active) : undefined;
    if (!active || !matrix || !model.meshOf(active)) {
      if (!quiet) model.report('Choisissez d’abord un mesh (clic dans la vue ou dans l’arborescence), puis tracez le trait du couteau.');
      return undefined;
    }
    const rect = layer.getBoundingClientRect();
    const rayA = scene.ray(ndc(rect.left + a.x, rect.top + a.y));
    const rayB = scene.ray(ndc(rect.left + b.x, rect.top + b.y));
    const back = invert(Array.from(matrix.elements));
    const toLocal = (point: Vector3) => transformPoint(back, [point.x, point.y, point.z]);
    const a0 = toLocal(rayA.origin);
    const a1 = toLocal(rayA.origin.clone().add(rayA.direction));
    const b1 = toLocal(rayB.origin.clone().add(rayB.direction));
    const plane: CutPlane = { point: a0, normal: cross(sub(a1, a0), sub(b1, a0)) };
    const view = size();
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const span = Math.max(1e-9, dx * dx + dy * dy);
    // Two pixels of slack at each end: a line drawn to an edge reaches it.
    const slack = 2 / Math.sqrt(span);
    const keep = (point: Vec3) => {
      const p = scene.project(active, point, view);
      if (p.behind) return false;
      const s = ((p.x - a.x) * dx + (p.y - a.y) * dy) / span;
      return (whole || (s >= -slack && s <= 1 + slack)) && scene.visible(active, point, view);
    };
    return { plane, keep };
  }

  /**
   * The knife's line of several segments (docs/53 § 7.3 ter): a click puts a point (snapped as the
   * ends of a line), the next segment follows the pointer; a click on the last point (a double
   * click), or Entrée, cuts along every segment in one undo step; Échap drops it. The view moving
   * drops it too (the points are on the screen).
   */
  let path: Snap[] | undefined;
  function drawPath(hover?: Snap) {
    if (!path) {
      pathLine.style.display = 'none';
      delete host.dataset.meshKnifePath;
      showMirrorCut(undefined);
      if (bladeLine.style.display === 'none' && !host.dataset.meshKnifeSnap && loopLine.style.display === 'none') blade.style.display = 'none';
      return;
    }
    const points = hover ? [...path, hover] : path;
    showMirrorCut(points.slice(1).map((point, i) => [points[i]!, point, false] as const));
    pathLine.setAttribute('points', points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
    pathLine.style.display = '';
    blade.style.display = '';
    host.dataset.meshKnifePath = String(path.length);
  }
  function dropPath() {
    if (!path) return false;
    path = undefined;
    drawPath();
    return true;
  }
  function abandonPath() {
    if (dropPath()) model.report('Couteau : ligne abandonnée (la vue a bougé). Cliquez de nouveau ses points.');
  }
  /** Cuts along the line of points (two at least). Returns whether there was a line. */
  function finishPath() {
    const points = path;
    if (!points) return false;
    dropPath();
    if (points.length < 2) { model.report('Couteau : posez au moins deux points (clics), puis Entrée ou double-clic.'); return true; }
    const cuts: { plane: CutPlane; keep: (point: Vec3) => boolean }[] = [];
    for (let i = 1; i < points.length; i++) {
      const cut = cutOf(points[i - 1]!, points[i]!, false);
      if (!cut) return true;
      cuts.push(cut);
    }
    model.knifePath(cuts);
    return true;
  }

  /**
   * « Coupe en boucle » (docs/53 § 7.3 quater): the ring of quads through the edge of the active
   * mesh nearest the pointer, each crossed quad as the pair of its two ring edges, and each ring edge
   * with its end on the side the share counts from (`edgeRingSides`).
   */
  type Ring = { sides: Map<number, number>; quads: [number, number][]; faces: number[] };
  /** With « Symétrie X » (§ 7.3 quinquies): where the cut's image is drawn, as `loopCutMirror` says. */
  type LoopImage = { ring: 'same' | 'other' | 'none'; flip: boolean; other?: Ring };
  type LoopHover = Ring & { node: string; edge: number; asset: unknown; mirror: -1 | 0 | 1 | 2; image?: LoopImage };
  /** Whether each face of the hovered mesh is seen, for one camera and one document (`showLoop`). */
  let seenFaces: { at: string; node: string; asset: unknown; faces: Map<number, boolean> } | undefined;
  let loop: LoopHover | undefined;
  let loopShare = 0.5;
  function loopUnder(x: number, y: number): LoopHover | undefined {
    const active = model.selection.active;
    const found = active ? hit(x, y) : undefined;
    const mesh = found && found.node === active ? model.meshOf(active) : undefined;
    if (!found || !mesh || found.edge === undefined) return undefined;
    // The symmetry plane's axis, −1 when off: a change of either asks the ring again.
    const mirror = model.modelMirror ? model.mirrorAxis : -1;
    if (loop && loop.node === found.node && loop.edge === found.edge && loop.asset === model.asset && loop.mirror === mirror) return loop;
    const ring = ringOf(mesh, found.edge);
    if (!ring.quads.length) return undefined;
    let image: LoopImage | undefined;
    if (mirror >= 0) {
      const where = loopCutMirror(mesh, found.edge, 1e-4, model.mirrorAxis);
      image = { ring: where.ring, flip: where.flip, ...(where.ring === 'other' ? { other: ringOf(mesh, where.edge) } : {}) };
    }
    return { node: found.node, edge: found.edge, ...ring, asset: model.asset, mirror, ...(image ? { image } : {}) };
  }
  /** The ring of quads through `edge`: each edge with its measuring end, each quad by its two ring edges. */
  function ringOf(mesh: EditableMesh, edge: number): Ring {
    const sides = edgeRingSides(mesh, edge);
    const quads: [number, number][] = [];
    const faces: number[] = [];
    for (const face of mesh.faces) {
      if (face.verts.length !== 4) continue;
      const crossed = face.verts.map((v, k) => edgeKey(v, face.verts[(k + 1) % 4]!)).filter(key => sides.has(key));
      if (crossed.length === 2) { quads.push([crossed[0]!, crossed[1]!]); faces.push(face.id); }
    }
    return { sides, quads, faces };
  }
  /** Draws the loop at `share` (or hides it). */
  function showLoop(next: LoopHover | undefined, share = 0.5) {
    loop = next;
    loopShare = share;
    if (!next) {
      if (loopLine.style.display !== 'none') {
        loopLine.style.display = 'none';
        loopLine.removeAttribute('d');
        delete host.dataset.meshLoopCut;
        delete host.dataset.meshLoopCount;
        delete host.dataset.meshLoopSeen;
        delete host.dataset.meshLoopMirror;
        if (bladeLine.style.display === 'none' && !host.dataset.meshKnifeSnap) blade.style.display = 'none';
      }
      return;
    }
    const mesh = model.meshOf(next.node);
    if (!mesh) return showLoop(undefined);
    const view = size();
    const at = (sides: Map<number, number>, key: number, share: number) => {
      const side = sides.get(key)!;
      const [a, b] = edgeEnds(key);
      const other = side === a ? b : a;
      const p = (v: number, i: number) => mesh.positions[v * 3 + i]!;
      return scene.project(next.node, [0, 1, 2].map(i => p(side, i) + (p(other, i) - p(side, i)) * share) as unknown as Vec3, view);
    };
    // Only across the quads seen (as the knife and the box): a quad turned away from the eye is
    // not; else its centre must be the first thing along its ray. Kept per face for one camera and
    // one document, so that the rings hovered next reuse it (« Rayons X »: all of them).
    const camera = `${scene.camera.matrixWorld.elements.join()}|${scene.camera.projectionMatrix.elements.join()}|${scene.xrayOn}|${view.width}x${view.height}`;
    if (!seenFaces || seenFaces.at !== camera || seenFaces.node !== next.node || seenFaces.asset !== model.asset) {
      seenFaces = { at: camera, node: next.node, asset: model.asset, faces: new Map() };
    }
    const known = seenFaces.faces;
    const matrix = scene.matrixOf(next.node);
    const eye = scene.camera.position;
    const orthographic = 'isOrthographicCamera' in scene.camera && scene.camera.isOrthographicCamera === true;
    const forward = scene.camera.getWorldDirection(new Vector3());
    const seenOf = (ids: readonly number[]) => ids.map(id => {
      const cached = known.get(id);
      if (cached !== undefined) return cached;
      const face = mesh.faces.find(item => item.id === id);
      let shown = false;
      if (face) {
        const centre = new Vector3(...faceCenter(mesh, face));
        const tip = new Vector3(...faceCenter(mesh, face)).add(new Vector3(...faceNormal(mesh, face)));
        if (matrix) { centre.applyMatrix4(matrix); tip.applyMatrix4(matrix); }
        // Turned away (seen from behind): not seen, without a ray; through the surfaces, all are.
        const towards = orthographic ? forward.clone().negate() : eye.clone().sub(centre);
        shown = scene.xrayOn || (tip.sub(centre).dot(towards) > 0 && scene.visible(next.node, faceCenter(mesh, face), view));
      }
      known.set(id, shown);
      return shown;
    });
    const seen = seenOf(next.faces);
    // Several loops: spread by « Écart », the group centred where the pointer is along the edge.
    const count = model.loopCutCount;
    const shares = loopCutShares(count, model.loopCutSpread, share);
    let d = '';
    const draw = (ring: Ring, values: readonly number[], shown: readonly boolean[]) => {
      for (const value of values) {
        const points = new Map([...ring.sides.keys()].map(key => [key, at(ring.sides, key, value)]));
        ring.quads.forEach(([a, b], index) => {
          const p = points.get(a)!;
          const q = points.get(b)!;
          if (p.behind || q.behind || !shown[index]) return;
          d += `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
        });
      }
    };
    // « Symétrie X »: the image is drawn too, where the cut will make it (in this ring or another).
    const image = next.image;
    const mirrored = image?.ring === 'same' ? mirroredShares(shares, image.flip) : shares;
    const own = image?.ring === 'same' && mirrored.length <= LOOP_CUT_MOST ? mirrored : shares;
    draw(next, own, seen);
    if (image?.ring === 'other' && image.other?.quads.length) {
      draw(image.other, shares.map(p => (image.flip ? 1 - p : p)), seenOf(image.other.faces));
    }
    loopLine.setAttribute('d', d);
    loopLine.style.display = '';
    if (drag?.kind === 'loopcut') loopLine.dataset.sliding = ''; else delete loopLine.dataset.sliding;
    blade.style.display = '';
    host.dataset.meshLoopCut = `${next.quads.length}:${Math.round(share * 100)}`;
    host.dataset.meshLoopSeen = String(seen.filter(Boolean).length);
    host.dataset.meshLoopCount = String(count);
    if (image) host.dataset.meshLoopMirror = image.ring === 'same' ? (own.length > shares.length ? 'ring' : 'own') : image.ring;
    else delete host.dataset.meshLoopMirror;
  }
  /** The share of the hovered edge under the pointer (steps of 5 %; `free`: 1 %). */
  function loopShareAt(x: number, y: number, free: boolean) {
    const mesh = loop ? model.meshOf(loop.node) : undefined;
    if (!loop || !mesh) return 0.5;
    const side = loop.sides.get(loop.edge)!;
    const [a, b] = edgeEnds(loop.edge);
    const other = side === a ? b : a;
    const view = size();
    const point = (v: number): Vec3 => [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!];
    const p = scene.project(loop.node, point(side), view);
    const q = scene.project(loop.node, point(other), view);
    const here = local(x, y);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const span = dx * dx + dy * dy;
    // An edge seen end-on: the share cannot be read on screen, the middle stays.
    if (span < 4) return 0.5;
    const share = ((here.x - p.x) * dx + (here.y - p.y) * dy) / span;
    const step = free ? 0.01 : 0.05;
    return Math.min(0.95, Math.max(0.05, Math.round(share / step) * step));
  }

  /**
   * A moving part under the pointer, to pose by a drag: a slide follows the pointer along its axis
   * as seen on screen (its whole travel between where it starts and ends); a turn takes one pixel
   * a degree to the right (at least 60 pixels for the whole travel), so that a door opens under
   * the hand whatever the view.
   */
  /** The joint whose circle, segment or handle is within 10 px of the pointer (lot AR-4). */
  function jointAt(x: number, y: number): JointGizmo | undefined {
    if (!synced) sync();
    const view = size();
    const at = local(x, y);
    let best: { joint: JointGizmo; distance: number } | undefined;
    const near = (joint: JointGizmo, a: Vector3, b: Vector3, reach = 10) => {
      const p = scene.screenOf(a, view);
      const q = scene.screenOf(b, view);
      if (p.behind || q.behind) return;
      const d = new Vector2(q.x - p.x, q.y - p.y);
      const t = d.lengthSq() ? Math.max(0, Math.min(1, ((at.x - p.x) * d.x + (at.y - p.y) * d.y) / d.lengthSq())) : 0;
      const distance = Math.hypot(at.x - (p.x + d.x * t), at.y - (p.y + d.y * t));
      if (distance <= reach && (!best || distance < best.distance)) best = { joint, distance: distance - (reach - 10) };
    };
    for (const joint of scene.joints) {
      const span = joint.max - joint.min;
      const steps = joint.kind === 'turn' ? Math.max(4, Math.ceil(Math.abs(span) / 10)) : 1;
      for (let k = 0; k < steps; k++) near(joint, jointPoint(joint, joint.min + (span * k) / steps), jointPoint(joint, joint.min + (span * (k + 1)) / steps));
      // The handle's ring (lot AR-5) counts more: grabbing where the part stands.
      near(joint, jointPoint(joint, joint.amount), jointPoint(joint, joint.amount), 16);
    }
    return best?.joint;
  }

  /**
   * The share of a joint under the pointer (lot AR-4): a turn reads the angle of the pointer on
   * its circle's plane (unwrapped near where it stands), a slide the nearest point of its axis.
   * Steps of 1 % (Ctrl: free), as when a piece is dragged.
   */
  function jointShare(joint: JointGizmo, x: number, y: number, free: boolean): number | undefined {
    const ray = scene.ray(ndc(x, y));
    let amount: number;
    if (joint.kind === 'turn') {
      const point = ray.intersectPlane(new Plane().setFromNormalAndCoplanarPoint(joint.axis, joint.origin), new Vector3());
      if (!point) return undefined;
      const v = point.sub(joint.origin);
      const angle = (Math.atan2(joint.axis.dot(new Vector3().crossVectors(joint.ref, v)), joint.ref.dot(v)) * 180) / Math.PI;
      amount = angle + 360 * Math.round((joint.amount - angle) / 360);
    } else {
      const far = 1000;
      const on = new Vector3();
      ray.distanceSqToSegment(joint.origin.clone().addScaledVector(joint.axis, -far), joint.origin.clone().addScaledVector(joint.axis, far), undefined, on);
      amount = on.sub(joint.origin).dot(joint.axis);
    }
    const span = joint.max - joint.min;
    if (!span) return undefined;
    const share = Math.min(1, Math.max(0, (amount - joint.min) / span));
    return free ? share : Math.round(share * 100) / 100;
  }

  function poseStart(x: number, y: number, key: string): Drag | undefined {
    const found = hit(x, y);
    const part = found ? partOfNode(model.asset, found.node) : undefined;
    if (!part) return undefined;
    const base = model.preview.get(part.id) ?? 0;
    const common = { kind: 'pose' as const, x, y, moved: false, add: false, key, part: part.id, base };
    if (part.kind === 'slide') {
      const node = model.node(part.node);
      const view = size();
      const scale = node?.scale[{ x: 0, y: 1, z: 2 }[part.axis]] || 1;
      const end: Vec3 = [0, 0, 0];
      end[{ x: 0, y: 1, z: 2 }[part.axis]] = part.travel / scale;
      const a = scene.project(part.node, [0, 0, 0], view);
      const b = scene.project(part.node, end, view);
      const along = new Vector2(b.x - a.x, b.y - a.y);
      if (!a.behind && !b.behind && along.lengthSq() >= 400) return { ...common, along };
    }
    return { ...common, perPixel: part.kind === 'turn' ? 1 / Math.max(60, Math.abs(part.travel)) : 1 / 200 };
  }

  /**
   * Where a slide of the chosen edges goes on screen (docs/53 § 7.3 bis): the moved points' middle
   * at +50 % against at rest. The pointer's motion along it gives the share, whatever the view.
   * None when nothing would move, the edges cross, or the motion is too small to read (< 4 px).
   */
  function slideDirection() {
    const active = model.selection.active;
    const mesh = active ? model.meshOf(active) : undefined;
    if (!active || !mesh || !model.edges.length) return undefined;
    let result: ReturnType<typeof slideEdges>;
    try { result = slideEdges(mesh, model.edges, 0.5); } catch { return undefined; }
    if (!result.moved.length) return undefined;
    const middle = (positions: readonly number[]): Vec3 => {
      const sum: Vec3 = [0, 0, 0];
      for (const v of result.moved) for (let k = 0; k < 3; k++) sum[k] = sum[k]! + positions[v * 3 + k]!;
      return [sum[0] / result.moved.length, sum[1] / result.moved.length, sum[2] / result.moved.length];
    };
    const view = size();
    const a = scene.project(active, middle(mesh.positions), view);
    const b = scene.project(active, middle(result.mesh.positions), view);
    const along = new Vector2(b.x - a.x, b.y - a.y);
    return a.behind || b.behind || along.lengthSq() < 16 ? undefined : along;
  }

  type Hit = ReturnType<typeof hit>;
  /** Whether a hit is on an element of the current kind (point, edge or face) that a drag can take. */
  function elementUnder(found: Hit) {
    if (!found || found.face === undefined || !model.meshOf(found.node)) return false;
    return model.element === 'vertex' ? found.vertex !== undefined : model.element === 'edge' ? found.edgeNear : true;
  }

  /**
   * The world point where the pointer holds a chosen point, edge or face of the active mesh, and the
   * face when it is one. Points and edges are looked for on the screen, so that one on the outline
   * is held from just outside the mesh too.
   */
  function chosenAt(x: number, y: number, found: Hit): { point: Vector3; face?: number } | undefined {
    const active = model.selection.active;
    const mesh = active ? model.meshOf(active) : undefined;
    const matrix = active ? scene.matrixOf(active) : undefined;
    if (!active || !mesh || !matrix) return undefined;
    if (model.element === 'face') {
      return found && found.node === active && found.face !== undefined && model.selection.faces.includes(found.face) ? { point: found.point.clone(), face: found.face } : undefined;
    }
    const view = size();
    const here = local(x, y);
    const at = (v: number): Vec3 => [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!];
    let best = model.element === 'vertex' ? 14 : 12;
    let held: Vec3 | undefined;
    const segments = model.element === 'vertex' ? model.selection.vertices.map(v => [v, v] as const) : model.edges.map(edgeEnds);
    for (const [v, w] of segments) {
      const a = at(v);
      const b = at(w);
      const p = scene.project(active, a, view);
      const q = scene.project(active, b, view);
      if (p.behind || q.behind) continue;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const t = Math.max(0, Math.min(1, ((here.x - p.x) * dx + (here.y - p.y) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
      const distance = Math.hypot(p.x + dx * t - here.x, p.y + dy * t - here.y);
      if (distance > best) continue;
      const point = a.map((value, k) => value + (b[k]! - value) * t) as Vec3;
      if (!scene.visible(active, point, view)) continue;
      best = distance;
      held = point;
    }
    return held ? { point: new Vector3(...held).applyMatrix4(matrix) } : undefined;
  }

  /**
   * The drag that moves the chosen points, edges or faces. Points follow the pointer, in the plane
   * facing the view; chosen faces go along their normal and edges along their neighbours, unless
   * `free` (Alt), the « Déplacer » tool, or a direction that cannot be read on the screen (a face
   * seen from the front): they then follow the pointer too.
   */
  function elementDrag(held: { point: Vector3; face?: number }, x: number, y: number, key: string, free: boolean): Drag {
    const common = { x, y, moved: false, add: false, key };
    const active = model.selection.active!;
    const mesh = model.meshOf(active)!;
    if (!free && tools.tool !== 'move') {
      const face = held.face === undefined ? undefined : mesh.faces.find(item => item.id === held.face);
      if (face) {
        // Screen direction of the face normal: dragging along it pushes or pulls the faces.
        const normal = faceNormal(mesh, face);
        const centre = faceCenter(mesh, face);
        const view = size();
        const a = scene.project(active, centre, view);
        const b = scene.project(active, centre.map((value, k) => value + normal[k]! * 0.1) as Vec3, view);
        const screen = new Vector2(b.x - a.x, b.y - a.y);
        if (screen.lengthSq() > 4) return { kind: 'push', ...common, normal, screen };
      }
      const along = model.element === 'edge' ? slideDirection() : undefined;
      if (along) return { kind: 'slide', ...common, along };
    }
    const plane = new Plane().setFromNormalAndCoplanarPoint(scene.camera.getWorldDirection(new Vector3()), held.point);
    const from = scene.ray(ndc(x, y)).intersectPlane(plane, new Vector3()) ?? held.point.clone();
    return { kind: 'follow', ...common, plane, from, total: new Vector3() };
  }

  layer.addEventListener('contextmenu', event => event.preventDefault());
  layer.addEventListener('pointerdown', event => {
    layer.focus({ preventScroll: true });
    if (grab) {
      event.preventDefault();
      if (event.button === 0) { grabTo(event.clientX, event.clientY, event.ctrlKey || event.metaKey); endGrab(true); }
      else if (event.button === 2) endGrab(false);
      else return;
      return;
    }
    if (!attach()) return;
    layer.setPointerCapture(event.pointerId);
    const key = `drag-${++snap}`;
    const add = event.shiftKey || event.ctrlKey || event.metaKey;
    // Maj held when the right button goes down: for the whole drag the view slides on the ground,
    // height locked, as the rooms' « Caméra au sol » (greg, 2026-12-12).
    if (event.button === 2) { drag = { kind: 'pan', x: event.clientX, y: event.clientY, moved: false, add, key, ground: event.shiftKey || event.ctrlKey }; return; }
    // The middle button held turns around the pivot, in « Vue » as in every other tool (greg,
    // 2026-12-11); a press without a move chooses nothing.
    if (event.button === 1) { event.preventDefault(); drag = { kind: 'orbit', x: event.clientX, y: event.clientY, moved: false, add, key, middle: true }; return; }
    if (event.button !== 0) return;
    // « Vue »: the left button only turns around.
    if (tools.tool === 'view') { drag = { kind: 'orbit', x: event.clientX, y: event.clientY, moved: false, add, key }; return; }
    // A handle of the gizmo (Déplacer, Tourner, Échelle) under the pointer.
    if (!synced) sync();
    const handle = tools.start(scene.ray(ndc(event.clientX, event.clientY)));
    if (handle) {
      interacting = true;
      drag = { kind: 'tool', x: event.clientX, y: event.clientY, moved: true, add, key, tool: handle };
      return;
    }
    // « Sélection au cercle »: what the circle covers is added (Maj or Ctrl: taken out), then along the drag.
    if (tools.tool === 'circle' && (model.mode === 'model' || model.mode === 'paint')) {
      if (!model.selection.active || !model.activeMesh) {
        const found = hit(event.clientX, event.clientY);
        if (found && model.meshOf(found.node)) model.select([selectable(found.node)]);
        else model.report('Sélection au cercle : choisissez d’abord l’élément (clic dessus).');
        return;
      }
      interacting = true;
      drag = { kind: 'circle', x: event.clientX, y: event.clientY, moved: true, add, key };
      const here = local(event.clientX, event.clientY);
      showCircle(here.x, here.y);
      circleAt(here.x, here.y, add);
      return;
    }
    // « Pinceau »: paints at once, then along the drag.
    if (tools.tool === 'brush' && model.mode === 'paint' && !event.shiftKey) {
      interacting = true;
      drag = { kind: 'brush', x: event.clientX, y: event.clientY, moved: true, add, key };
      brushAt(event.clientX, event.clientY, key);
      return;
    }
    // « Couteau »: a line drawn across the mesh.
    // With a line of points begun, Maj + clic puts the next point at a step of 15°.
    if (tools.tool === 'knife' && model.mode === 'model' && (!event.shiftKey || path)) {
      interacting = true;
      const here = local(event.clientX, event.clientY);
      const start = snapAt(here.x, here.y, event.ctrlKey || event.metaKey);
      drag = { kind: 'knife', x: event.clientX, y: event.clientY, moved: false, add, key, start };
      return;
    }
    // « Coupe en boucle »: over a ring of quads, the press starts placing a loop.
    if (tools.tool === 'loopcut' && model.mode === 'model' && !event.shiftKey) {
      const under = loopUnder(event.clientX, event.clientY);
      if (under) {
        interacting = true;
        drag = { kind: 'loopcut', x: event.clientX, y: event.clientY, moved: false, add, key };
        showLoop(under, 0.5);
        return;
      }
    }
    // A circle or a segment of a joint (lot AR-4): dragged, it turns or slides its part.
    if ((model.mode === 'configure' || model.mode === 'assemble') && (tools.tool === 'select' || tools.tool === 'move') && !add) {
      const joint = jointAt(event.clientX, event.clientY);
      if (joint) {
        interacting = true;
        drag = { kind: 'joint', x: event.clientX, y: event.clientY, moved: true, add, key, joint };
        host.dataset.meshJointDrag = joint.id;
        return;
      }
    }
    // Mouvement, « Sélection »: a moving part grabbed in the view is posed (docs/53 § 7.6 quater).
    if (model.mode === 'configure' && tools.tool === 'select' && !event.shiftKey && !add) {
      const grabbed = poseStart(event.clientX, event.clientY, key);
      if (grabbed) { drag = grabbed; return; }
    }
    if (event.shiftKey && !event.altKey) { drag = { kind: 'box', x: event.clientX, y: event.clientY, moved: false, add: event.ctrlKey || event.metaKey || event.shiftKey, key }; return; }
    const found = hit(event.clientX, event.clientY);
    // Dragging what is selected moves it.
    if (found && model.mode === 'assemble' && model.selection.nodes.includes(selectable(found.node)) && !add) {
      const vertical = event.altKey;
      const normal = vertical ? scene.camera.getWorldDirection(new Vector3()).setY(0).normalize().negate() : new Vector3(0, 1, 0);
      if (vertical && normal.lengthSq() < 1e-6) normal.set(0, 0, 1);
      const plane = new Plane().setFromNormalAndCoplanarPoint(normal, found.point);
      drag = { kind: 'move', x: event.clientX, y: event.clientY, moved: false, add, plane, from: found.point.clone(), key };
      return;
    }
    // Modélisation: the left button never turns the view (greg, 2026-12-22: middle and right buttons
    // do). On a point, an edge or a face it moves what is chosen (an element not chosen yet is
    // chosen first); elsewhere, or with Ctrl, it draws the selection rectangle.
    if (model.mode === 'model') {
      const common = { x: event.clientX, y: event.clientY, moved: false, add, key };
      if (tools.tool === 'pivot' || tools.tool === 'loopcut') drag = { kind: 'still', ...common };
      else {
        const chosen = add ? undefined : chosenAt(event.clientX, event.clientY, found);
        if (chosen) drag = elementDrag(chosen, event.clientX, event.clientY, key, event.altKey);
        else drag = { kind: !add && elementUnder(found) ? 'take' : 'box', ...common };
      }
      return;
    }
    drag = { kind: 'orbit', x: event.clientX, y: event.clientY, moved: false, add, key };
  });
  /** The circle around local (x, y), at its radius. */
  function showCircle(x: number, y: number) {
    Object.assign(circle.style, { left: `${x - circleRadius}px`, top: `${y - circleRadius}px`, width: `${circleRadius * 2}px`, height: `${circleRadius * 2}px` });
    circle.dataset.meshCircle = String(circleRadius);
    circle.hidden = false;
  }
  layer.addEventListener('pointerleave', () => {
    if (tools.tool === 'circle' && !drag) circle.hidden = true;
    if (drag) return;
    hoverEdge();
    showSnaps(undefined, undefined);
    showLoop(undefined);
  });
  layer.addEventListener('pointermove', event => {
    pointer = { x: event.clientX, y: event.clientY };
    if (grab) { grabTo(event.clientX, event.clientY, event.ctrlKey || event.metaKey); return; }
    if (tools.tool === 'circle' && (model.mode === 'model' || model.mode === 'paint')) {
      const here = local(event.clientX, event.clientY);
      showCircle(here.x, here.y);
      if (drag?.kind === 'circle') { circleAt(here.x, here.y, drag.add); return; }
    }
    if (!drag) {
      // A resting pointer over a handle lights it up (as in the rooms).
      if (event.buttons === 0 && scene.gizmo.group.visible && tools.hover(scene.ray(ndc(event.clientX, event.clientY)))) {
        host.dataset.meshGizmo = `${scene.gizmo.mode}${tools.hot ? `:${tools.hot}` : ''}`;
        invalidate();
      }
      if (event.buttons === 0) hoverEdge(event.clientX, event.clientY);
      // « Couteau »: where the line would start.
      if (event.buttons === 0 && tools.tool === 'knife' && model.mode === 'model') {
        const end = knifeEnd(path?.[path.length - 1], event);
        showSnaps(undefined, end);
        if (path) drawPath(end);
      }
      // « Coupe en boucle »: the loop through the edge under the pointer, in the middle.
      if (event.buttons === 0 && tools.tool === 'loopcut' && model.mode === 'model') {
        const under = loopUnder(event.clientX, event.clientY);
        if (under !== loop || loopShare !== 0.5) showLoop(under, 0.5);
      }
      return;
    }
    if (drag.kind === 'tool') {
      drag.tool!.move(scene.ray(ndc(event.clientX, event.clientY)), event.ctrlKey || event.metaKey, event.shiftKey);
      return;
    }
    if (drag.kind === 'brush') {
      brushAt(event.clientX, event.clientY, drag.key);
      return;
    }
    if (drag.kind === 'joint' && drag.joint) {
      const share = jointShare(drag.joint, event.clientX, event.clientY, event.ctrlKey || event.metaKey);
      if (share !== undefined && model.posePart(drag.joint.id, share, drag.key)) {
        const part = model.asset.config.parts.find(item => item.id === drag!.joint!.id);
        if (part) drag.joint = { ...drag.joint, amount: partAmount(part, share) };
      }
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      // An element not chosen yet: the drag chooses it (as a click where it began), then moves it.
      if (drag.kind === 'take') {
        const { x, y, key } = drag;
        click(x, y, false);
        const chosen = chosenAt(x, y, hit(x, y));
        drag = chosen ? elementDrag(chosen, x, y, key, event.altKey) : { ...drag, kind: 'still' };
      }
      drag.moved = true;
      interacting = true;
      if (drag.kind !== 'loopcut') showLoop(undefined);
      if (drag.kind === 'orbit' || drag.kind === 'pan') abandonPath();
      if ((drag.kind === 'orbit' || drag.kind === 'pan') && editPivotShown()) scene.showPivot(true);
    }
    if (drag.kind === 'orbit') {
      scene.orbit(dx * 0.008, dy * 0.008);
      drag.x = event.clientX;
      drag.y = event.clientY;
      invalidate();
    } else if (drag.kind === 'pan') {
      if (drag.ground) scene.panGround(dx, dy); else scene.pan(dx, dy);
      if (editPivotShown()) scene.showPivot(true);
      drag.x = event.clientX;
      drag.y = event.clientY;
      invalidate();
    } else if (drag.kind === 'slide' && drag.along) {
      // Half the slide per length of `along`; steps of 1 % (Ctrl: free).
      const share = (dx * drag.along.x + dy * drag.along.y) / drag.along.lengthSq() * 0.5;
      const amount = Math.max(-0.95, Math.min(0.95, event.ctrlKey || event.metaKey ? share : Math.round(share * 100) / 100));
      model.slideEdges(amount);
      host.dataset.meshSliding = String(Math.round(amount * 100));
    } else if (drag.kind === 'pose' && drag.part) {
      const along = drag.along;
      const share = along
        ? drag.base! + (dx * along.x + dy * along.y) / along.lengthSq()
        : drag.base! + dx * drag.perPixel!;
      // Steps of 1 % (Ctrl: free) keep keys tidy.
      const stepped = event.ctrlKey || event.metaKey ? share : Math.round(share * 100) / 100;
      if (!model.posePart(drag.part, stepped, drag.key)) drag.part = undefined;
      host.dataset.meshPosing = drag.part ?? '';
    } else if (drag.kind === 'loopcut') {
      if (loop) showLoop(loop, loopShareAt(event.clientX, event.clientY, event.ctrlKey || event.metaKey));
    } else if (drag.kind === 'knife') {
      const a = drag.start ?? local(drag.x, drag.y);
      const b = knifeEnd(a, event);
      bladeLine.setAttribute('x1', String(a.x));
      bladeLine.setAttribute('y1', String(a.y));
      bladeLine.setAttribute('x2', String(b.x));
      bladeLine.setAttribute('y2', String(b.y));
      bladeLine.style.display = '';
      showSnaps(a, b);
      showMirrorCut([[a, b, event.altKey]]);
    } else if (drag.kind === 'box') {
      const a = local(drag.x, drag.y);
      const b = local(event.clientX, event.clientY);
      Object.assign(box.style, { left: `${Math.min(a.x, b.x)}px`, top: `${Math.min(a.y, b.y)}px`, width: `${Math.abs(a.x - b.x)}px`, height: `${Math.abs(a.y - b.y)}px` });
      box.hidden = false;
    } else if (drag.kind === 'move' && drag.plane && drag.from) {
      const ray = scene.ray(ndc(event.clientX, event.clientY));
      const point = ray.intersectPlane(drag.plane, new Vector3());
      if (!point) return;
      const delta = point.clone().sub(drag.from);
      // Steps of 1 cm (Ctrl: free) keep the asset tidy for the game's grid.
      const step = event.ctrlKey ? 0 : 0.01;
      const snapped = delta.toArray().map(value => (step ? Math.round(value / step) * step : value)) as Vec3;
      if (snapped.every(value => Math.abs(value) < 1e-9)) return;
      model.moveNodes(snapped, drag.key);
      drag.from.add(new Vector3(...snapped));
    } else if (drag.kind === 'follow' && drag.plane && drag.total) {
      follow({ plane: drag.plane, from: drag.from!, key: drag.key, total: drag.total }, event.clientX, event.clientY, event.ctrlKey || event.metaKey);
    } else if (drag.kind === 'push' && drag.normal && drag.screen) {
      const along = (dx * drag.screen.x + dy * drag.screen.y) / drag.screen.lengthSq() * 0.1;
      const step = event.ctrlKey ? 0 : 0.005;
      const distance = step ? Math.round(along / step) * step : along;
      if (Math.abs(distance) < 1e-9) return;
      model.pushPull(distance, drag.key);
      drag.x = event.clientX;
      drag.y = event.clientY;
    }
  });
  const end = (event: PointerEvent) => {
    if (!drag) return;
    const current = drag;
    drag = undefined;
    interacting = false;
    box.hidden = true;
    bladeLine.style.display = 'none';
    if (!path) showMirrorCut(undefined);
    showSnaps(undefined, undefined);
    if (layer.hasPointerCapture(event.pointerId)) layer.releasePointerCapture(event.pointerId);
    if (current.kind === 'tool') current.tool!.end();
    else if (current.kind === 'slide') {
      delete host.dataset.meshSliding;
      if (current.moved) model.endSlide();
      else if (event.type === 'pointerup') click(event.clientX, event.clientY, current.add);
    }
    else if (current.kind === 'joint') {
      delete host.dataset.meshJointDrag;
      model.seal();
    }
    else if (current.kind === 'pose') {
      delete host.dataset.meshPosing;
      if (current.moved) model.seal();
      else if (event.type === 'pointerup') click(event.clientX, event.clientY, current.add, event.altKey);
    }
    else if (current.kind === 'loopcut') {
      const placed = loop;
      const share = current.moved ? loopShare : 0.5;
      showLoop(undefined);
      if (placed && event.type === 'pointerup') model.loopCutThrough(placed.edge, share);
    }
    else if (current.kind === 'knife') {
      // A line drawn: cut at once. A click: a point of a line of several segments; on the last
      // point again (a double click), the line is cut.
      const end = knifeEnd(current.moved && !path ? current.start ?? local(current.x, current.y) : path?.[path.length - 1], event);
      delete host.dataset.meshKnifeAngle;
      if (event.type !== 'pointerup') { /* cancelled */ }
      else if (current.moved && !path) knife(current.start ?? local(current.x, current.y), end, event.altKey);
      else {
        const last = path?.[path.length - 1];
        if (last && Math.hypot(last.x - end.x, last.y - end.y) < 5) finishPath();
        else {
          path = [...(path ?? []), end];
          drawPath();
          if (path.length === 1) model.report('Couteau : cliquez les points suivants ; Entrée ou double-clic pour couper, Échap pour abandonner.');
        }
      }
    }
    else if (current.kind === 'box' && current.moved) rectangle(local(current.x, current.y), local(event.clientX, event.clientY), current.add);
    else if (!current.moved && event.type === 'pointerup' && current.kind !== 'pan' && !current.middle && tools.tool !== 'view') {
      // Alt + clic: a loop of edges (Ctrl + Alt: a ring); Maj then adds to the choice.
      const ring = event.ctrlKey || event.metaKey;
      if (event.altKey && edgesChosen()) click(event.clientX, event.clientY, event.shiftKey, true, ring);
      // Mouvement: Alt + clic chooses the element itself, not its joint; « Pivot »: the exact point.
      else click(event.clientX, event.clientY, current.add, event.altKey && (model.mode === 'configure' || tools.tool === 'pivot'));
    }
    if (current.kind === 'orbit' || current.kind === 'pan') scene.showPivot(false);
    if (current.kind === 'move' || current.kind === 'push' || current.kind === 'follow' || current.kind === 'brush') model.seal();
    invalidate();
  };
  layer.addEventListener('pointerup', end);
  layer.addEventListener('pointercancel', end);
  layer.addEventListener('wheel', event => {
    event.preventDefault();
    // « Sélection au cercle »: the wheel grows or shrinks the circle (Ctrl: zooms as usual).
    if (tools.tool === 'circle' && (model.mode === 'model' || model.mode === 'paint') && event.deltaY !== 0 && !event.ctrlKey) {
      circleRadius = Math.max(6, Math.min(240, Math.round(circleRadius * (event.deltaY < 0 ? 1.15 : 1 / 1.15))));
      const here = local(event.clientX, event.clientY);
      showCircle(here.x, here.y);
      return;
    }
    // « Coupe en boucle » over a loop: the wheel sets how many loops (as in the usual modellers).
    if (loop && tools.tool === 'loopcut' && model.mode === 'model' && event.deltaY !== 0) {
      model.setLoopCutCount(model.loopCutCount + (event.deltaY < 0 ? 1 : -1));
      showLoop(loop, loopShare);
      model.report(`Coupe en boucle : ${model.loopCutCount} boucle(s) ; molette pour en changer, clic pour couper.`);
      return;
    }
    scene.zoom(Math.exp(Math.sign(event.deltaY) * Math.min(0.25, Math.abs(event.deltaY) * 0.0015)));
    moved();
  }, { passive: false });

  const resize = new ResizeObserver(() => invalidate());
  resize.observe(host);
  const unsubscribe = model.on(reason => { if (reason !== 'message' && reason !== 'saved') invalidate(true); });
  let stats: ((measured: { calls: number; triangles: number; frames: number }) => void) | undefined;

  return {
    scene,
    get leased() { return !!lease; },
    /** Takes the Studio's canvas (atelier opened). False when the room view could not lend it. */
    open() {
      const ok = attach();
      if (ok) {
        synced = false;
        invalidate(true);
        cameraBar.show(true);
      }
      return ok;
    },
    /** Gives the canvas back to the room (atelier closed, « Tester »). */
    close() {
      cameraBar.show(false);
      detach();
    },
    invalidate,
    particles(next: readonly ParticleJet[]) {
      if (!next.length && !jets.length) return;
      jets = next;
      invalidate();
    },
    onStats(listener: typeof stats) { stats = listener; },
    display(mode: DisplayMode) { scene.setDisplay(mode); host.dataset.meshDisplayMode = mode; invalidate(true); },
    view(preset: ViewPreset) { scene.view(preset); cameraBar.sync(); invalidate(); },
    projection(orthographic: boolean) { scene.orthographic = orthographic; host.dataset.meshProjection = orthographic ? 'ortho' : 'perspective'; invalidate(); },
    /** Collisions: the boxes alone, to see and choose them. */
    /** The image a zone shows in the view, once drawn (« Dépliage » draws the pieces over it). */
    zoneImage(material: number) {
      const shown = model.asset.materials[material];
      return shown?.picture ? pictures.provider(model.asset, model.resolve)?.(shown)?.image as HTMLCanvasElement | undefined : undefined;
    },
    collidersOnly(on: boolean) { scene.setCollidersOnly(on); host.dataset.meshCollidersOnly = String(on); invalidate(true); },
    grid(visible: boolean) { scene.grid.visible = visible; invalidate(); },
    /** « Rayons X »: see and choose through the surfaces (a rectangle then takes hidden faces and points too). */
    xray(on: boolean) { scene.setXray(on); host.dataset.meshXray = String(on); invalidate(); },
    /**
     * « Isoler »: only the chosen elements (and what they hold) are drawn, until it is turned off;
     * the asset is unchanged. Returns false when nothing is chosen.
     */
    isolate(on: boolean) {
      const ids = on ? new Set(model.selection.nodes.flatMap(id => subtree(model.asset, id))) : undefined;
      if (on && !ids!.size) {
        model.report('Isoler : choisissez d’abord un ou des éléments.');
        return false;
      }
      scene.setIsolated(ids);
      if (ids) host.dataset.meshIsolated = String(ids.size); else delete host.dataset.meshIsolated;
      invalidate(true);
      return true;
    },
    /** Frames the selection (or the whole asset). */
    frame() {
      if (!synced) sync();
      const ids = model.selection.nodes;
      scene.frame(ids.length ? nodesBounds(model.asset, ids) : undefined);
      cameraBar.sync();
      invalidate();
    },
    /** Catalogue picture (96 px) drawn with the lent renderer, then the view again. */
    picture() {
      if (!lease) return undefined;
      if (!synced) sync();
      const url = scene.picture(lease.renderer);
      invalidate();
      return url;
    },
    focus() { layer.focus({ preventScroll: true }); },
    /** Entrée: drops a copy that follows the pointer, or cuts along the knife's line of points. */
    finish() { return endGrab(true) || finishPath(); },
    /**
     * The chosen copy follows the pointer until a click (Maj + D, Ctrl + V). `key` is the copy's
     * step of « Annuler »: the move joins it. Returns false when nothing is chosen.
     */
    grab(key: string) {
      endGrab(true);
      if (!synced) sync();
      const center = model.transformCenter();
      if (!center) return false;
      const normal = scene.camera.getWorldDirection(new Vector3());
      grab = { plane: new Plane().setFromNormalAndCoplanarPoint(normal, new Vector3(...center)), key, total: new Vector3() };
      host.dataset.meshGrab = '';
      if (pointer) grabTo(pointer.x, pointer.y, true);
      model.report('La copie suit la souris : clic pour la poser (Ctrl : sans pas de 1 cm), Échap ou clic droit pour la laisser en place.');
      return true;
    },
    get grabbing() { return Boolean(grab); },
    /** Échap: drops the knife's line, or stops placing a loop cut (nothing is cut). Returns whether there was one. */
    cancel() {
      if (endGrab(false)) return true;
      if (dropPath()) { model.report('Couteau : ligne abandonnée.'); return true; }
      if (drag?.kind !== 'loopcut') return false;
      drag = undefined;
      interacting = false;
      showLoop(undefined);
      invalidate();
      return true;
    },
    /** The tools of the view: « Vue, Sélection, Déplacer, Tourner, Échelle ». */
    tools,
    get element() { return layer; },
    dispose() {
      disposed = true;
      unsubscribe();
      resize.disconnect();
      detach();
      cameraBar.dispose();
      lot?.dispose();
      scene.dispose();
      pictures.dispose();
      layer.remove();
      box.remove();
    },
  };
}

export type MeshViewport = ReturnType<typeof mountViewport>;
