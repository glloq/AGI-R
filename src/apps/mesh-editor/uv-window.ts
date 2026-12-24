import { createFloatingWindow } from '../floating-window';
import { edgeKey, type EditableMesh } from '../../geometry/mesh';
import { openEdges, piecesWith, uvBox, uvPieces, uvStretch } from '../../geometry/unwrap';
import { button, h } from '../terminal-editor/dom';
import type { MeshEditorModel } from './model';

/**
 * « Dépliage »: the pieces of the active element laid flat over the image of their zone (docs/181),
 * in a small window over the 3D view, open with « UV (option) ». A piece is chosen by a click (its
 * faces light up in the 3D view), dragged, and resized by its corner; a drag is one undo step.
 */
const SIZE = 268;
const PAD = 12;
/** Reach of the corner handle, in pixels. */
const GRIP = 9;

export function mountUvWindow(stage: HTMLElement | undefined, model: MeshEditorModel, picture: (material: number) => HTMLCanvasElement | undefined) {
  if (!stage) return { show() { /* no view, no window */ } };
  const window = createFloatingWindow(stage, { key: 'mesh-uv', title: 'Dépliage', label: 'Dépliage : les morceaux de l’élément à plat sur l’image', x: 12, y: 44, onClose: () => model.setUvOpen(false) });
  window.root.classList.add('mesh-uv-window');
  window.root.dataset.meshUvWindow = '';
  const canvas = h('canvas', { className: 'mesh-uv-map', tabIndex: -1 });
  canvas.dataset.meshUvMap = '';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Morceaux à plat : cliquer pour choisir, glisser pour déplacer');
  const zones = h('select', { title: 'Zone montrée : chaque zone a sa propre image' });
  zones.setAttribute('aria-label', 'Zone montrée');
  zones.dataset.meshUvZone = '';
  const zoneRow = h('label', { className: 'mesh-field' }, h('span', { textContent: 'Zone' }), zones);
  const facts = h('p', { className: 'mesh-note' });
  facts.dataset.meshFact = 'uv-pieces';
  const command = (label: string, how: 'turn' | 'mirror' | 'fill' | 'pack', title: string) => button(label, () => model.arrangeUv(how), title, { meshAction: `uv-${how}` });
  window.body.append(zoneRow, canvas, facts, h('div', { className: 'mesh-row' },
    command('Tourner', 'turn', 'Tourner d’un quart de tour les morceaux choisis (tous sans choix)'),
    command('Miroir', 'mirror', 'Retourner les morceaux choisis de gauche à droite (tous sans choix)'),
    command('Toute l’image', 'fill', 'Chaque morceau choisi (tous sans choix) montre l’image entière, étirée à sa forme'),
    command('Ranger', 'pack', 'Tous les morceaux côte à côte dans l’image, à la même échelle')));

  let on = false;
  let zone = 0;
  /** From UVs to the map's pixels; kept still during a drag. */
  let place = { x: 0, y: 0, scale: 1, wide: 1 };
  let drag: { faces: number[]; kind: 'move' | 'size'; key: string; u: number; v: number; at: [number, number]; size: number } | undefined;
  let serial = 0;

  const shownFaces = (mesh: EditableMesh) => mesh.faces.filter(face => face.uvs && face.material === zone);
  const toMap = (u: number, v: number) => [place.x + u * place.wide * place.scale, place.y - v * place.scale] as const;
  const fromMap = (x: number, y: number) => [(x - place.x) / (place.scale * place.wide), (place.y - y) / place.scale] as const;

  /** The faces of the pieces chosen, in the zone shown. */
  function chosen(mesh: EditableMesh) {
    const inZone = new Set(shownFaces(mesh).map(face => face.id));
    const faces = model.selection.faces.filter(id => inZone.has(id));
    return faces.length ? piecesWith(mesh, faces).flat() : [];
  }

  function fit(mesh: EditableMesh) {
    const wide = model.imageRatio(zone);
    const box = uvBox(mesh, shownFaces(mesh).map(face => face.id));
    // The image and every piece; a repeated projection is shown up to a few images away.
    const u0 = Math.max(-4, Math.min(0, box?.u0 ?? 0)) * wide;
    const u1 = Math.min(5, Math.max(1, box?.u1 ?? 1)) * wide;
    const v0 = Math.max(-4, Math.min(0, box?.v0 ?? 0));
    const v1 = Math.min(5, Math.max(1, box?.v1 ?? 1));
    const scale = (SIZE - PAD * 2) / Math.max(u1 - u0, v1 - v0);
    place = { wide, scale, x: SIZE / 2 - (u0 + u1) / 2 * scale, y: SIZE / 2 + (v0 + v1) / 2 * scale };
  }

  function drawMap(mesh: EditableMesh | undefined) {
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    if (canvas.width !== SIZE * ratio) canvas.width = canvas.height = SIZE * ratio;
    const context = canvas.getContext('2d')!;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = '#0c1419';
    context.fillRect(0, 0, SIZE, SIZE);
    const [x0, y1] = toMap(0, 0);
    const [x1, y0] = toMap(1, 1);
    const image = picture(zone);
    if (image) {
      context.globalAlpha = 0.75;
      context.drawImage(image, x0, y0, x1 - x0, y1 - y0);
      context.globalAlpha = 1;
    } else {
      // The same eight squares a side as « Damier UV » in the 3D view.
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        context.fillStyle = (i + j) % 2 ? '#26343d' : '#31424c';
        context.fillRect(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * j / 8, (x1 - x0) / 8, (y1 - y0) / 8);
      }
    }
    context.strokeStyle = '#7f97a3';
    context.strokeRect(x0, y0, x1 - x0, y1 - y0);
    if (!mesh) return;
    const lit = new Set(chosen(mesh));
    const open = openEdges(mesh);
    const edges = new Set(model.edges);
    const seams = new Path2D();
    const picked = new Path2D();
    for (const face of shownFaces(mesh)) {
      const uvs = face.uvs!;
      const outline = new Path2D();
      const points = face.verts.map((_, i) => toMap(uvs[i * 2]!, uvs[i * 2 + 1]!));
      points.forEach(([x, y], i) => {
        if (i) outline.lineTo(x, y); else outline.moveTo(x, y);
        const j = (i + 1) % points.length;
        const key = edgeKey(face.verts[i]!, face.verts[j]!);
        for (const [set, path] of [[open, seams], [edges, picked]] as const) if (set.has(key)) { path.moveTo(x, y); path.lineTo(points[j]![0], points[j]![1]); }
      });
      outline.closePath();
      context.fillStyle = lit.has(face.id) ? 'rgba(255, 182, 72, .38)' : 'rgba(120, 190, 220, .22)';
      context.fill(outline);
      context.strokeStyle = 'rgba(216, 230, 238, .45)';
      context.lineWidth = 1;
      context.stroke(outline);
    }
    context.strokeStyle = '#ff5a4f';
    context.lineWidth = 1.5;
    context.stroke(seams);
    context.strokeStyle = '#ffb648';
    context.lineWidth = 3;
    context.stroke(picked);
    const box = uvBox(mesh, lit);
    if (box) {
      const [bx0, by1] = toMap(box.u0, box.v0);
      const [bx1, by0] = toMap(box.u1, box.v1);
      context.lineWidth = 1;
      context.setLineDash([4, 3]);
      context.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
      context.setLineDash([]);
      context.fillStyle = '#ffb648';
      context.fillRect(bx1 - 4, by0 - 4, 8, 8);
    }
  }

  function draw() {
    if (!on) return;
    const mesh = model.activeMesh;
    const used = mesh ? [...new Set(mesh.faces.map(face => face.material))].sort((a, b) => a - b) : [];
    // The zone of what is chosen; else the one shown, or the first that carries an image.
    const last = mesh?.faces.find(face => face.id === model.selection.faces[model.selection.faces.length - 1]);
    if (last) zone = last.material;
    else if (!used.includes(zone)) zone = used.find(index => model.asset.materials[index]?.picture) ?? used[0] ?? 0;
    zoneRow.hidden = used.length < 2;
    zones.replaceChildren(...used.map(index => h('option', { value: String(index), textContent: model.asset.materials[index]?.label ?? `Zone ${index + 1}` })));
    zones.value = String(zone);
    if (mesh && !drag) fit(mesh);
    const faces = mesh ? shownFaces(mesh).map(face => face.id) : [];
    const pieces = mesh ? uvPieces(mesh).filter(piece => piece.some(id => faces.includes(id))).length : 0;
    facts.textContent = !mesh ? 'Choisissez un élément.' : !pieces ? 'Pas encore déplié : « Déplier », dans les outils.'
      : `${pieces} morceau${pieces > 1 ? 'x' : ''} · étirement ${uvStretch(mesh, faces, model.imageRatio)} %`;
    facts.dataset.pieces = String(pieces);
    drawMap(mesh);
  }
  zones.onchange = () => {
    zone = Number(zones.value);
    // Another zone's faces would bring the map back to it.
    if (model.selection.faces.length && model.selection.active) model.selectElements(model.selection.active, [], [], false, model.edges);
    else draw();
  };

  const pointer = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return [(event.clientX - rect.left) * SIZE / rect.width, (event.clientY - rect.top) * SIZE / rect.height] as const;
  };

  /** The face drawn last under a point of the map. */
  function faceAt(mesh: EditableMesh, u: number, v: number) {
    return shownFaces(mesh).reverse().find(({ uvs, verts }) => {
      let inside = false;
      for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
        const [ui, vi, uj, vj] = [uvs![i * 2]!, uvs![i * 2 + 1]!, uvs![j * 2]!, uvs![j * 2 + 1]!];
        if (vi > v !== vj > v && u < (uj - ui) * (v - vi) / (vj - vi) + ui) inside = !inside;
      }
      return inside;
    });
  }

  canvas.addEventListener('pointerdown', event => {
    const mesh = model.activeMesh;
    const active = model.selection.active;
    if (event.button !== 0 || !mesh || !active) return;
    event.preventDefault();
    const [x, y] = pointer(event);
    const [u, v] = fromMap(x, y);
    let faces = chosen(mesh);
    const box = uvBox(mesh, faces);
    const corner = box && toMap(box.u1, box.v1);
    const size = !!corner && Math.abs(corner[0] - x) <= GRIP && Math.abs(corner[1] - y) <= GRIP;
    if (!size) {
      const found = faceAt(mesh, u, v);
      if (!found) { if (faces.length && !event.shiftKey) model.selectElements(active, [], []); return; }
      const piece = piecesWith(mesh, [found.id])[0]!;
      const held = faces.includes(found.id);
      if (event.shiftKey) {
        const taken = new Set(piece);
        faces = held ? faces.filter(id => !taken.has(id)) : [...faces, ...piece];
        model.selectElements(active, faces, []);
        return;
      }
      if (!held) { faces = piece; model.selectElements(active, faces, []); }
    }
    const from = uvBox(mesh, faces)!;
    drag = { faces, kind: size ? 'size' : 'move', key: `uv-map-${++serial}`, u, v, at: [from.u0, from.v0], size: 1 };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag) return;
    const [u, v] = fromMap(...pointer(event));
    if (drag.kind === 'move') {
      const [du, dv] = [u - drag.u, v - drag.v];
      if (Math.abs(du) + Math.abs(dv) < 1e-4) return;
      if (!model.dragUv(drag.faces, { du, dv }, drag.key)) return;
      drag.u = u;
      drag.v = v;
      return;
    }
    // The opposite corner stays; the diagonal follows the pointer.
    const [w, t] = [(drag.u - drag.at[0]) * place.wide, drag.v - drag.at[1]];
    const total = Math.max(0.02, ((u - drag.at[0]) * place.wide * w + (v - drag.at[1]) * t) / Math.max(w * w + t * t, 1e-9));
    const factor = total / drag.size;
    if (Math.abs(factor - 1) < 1e-3 || !model.dragUv(drag.faces, { factor, at: drag.at }, drag.key)) return;
    drag.size = total;
  });
  const end = () => {
    if (!drag) return;
    drag = undefined;
    model.seal();
    draw();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  model.on(reason => { if (reason !== 'message' && reason !== 'preview') draw(); });
  return {
    show(next: boolean) {
      on = next;
      window.show(next);
      draw();
    },
  };
}
