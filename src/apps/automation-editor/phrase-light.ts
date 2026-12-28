import './phrase-light.css';
import { worldBox } from '../../content/collision-bodies';
import { entityBoxes } from '../../content/entity-boxes';
import { phraseObjects, type PhraseRole, type SpokenLine } from '../../content/logic-phrases';
import type { AutomationEditorHost } from './index';
import { BOX_EDGES, boxCorners, framing, hull, type Dot, type LitBox } from './light-boxes';
import type { PreviewAim } from './room-preview';

/** The pointer rests this long on a sentence before the view moves: crossing the list moves nothing. */
const DWELL = 280;
/** Below this share of the view's height, the largest object lit is too small to be recognised. */
const TINY = 1 / 9;
const SVG = 'http://www.w3.org/2000/svg';

interface Lit { readonly id: string; readonly boxes: readonly LitBox[]; readonly fill: SVGPathElement; readonly edges: SVGPathElement; readonly label: HTMLElement }

/**
 * ORCH-ÉCLAIR (docs/174, greg 2026-12-28): the objects of the sentence under the pointer are lit in
 * the 3D view, in the colours of its words. Drawn over the view, not in it: seen through the walls,
 * and no image of the level is drawn for it.
 */
export function mountPhraseLight(stage: HTMLElement, lab: AutomationEditorHost, aim: (target?: PreviewAim) => void) {
  const layer = document.createElement('div');
  layer.className = 'phrase-light';
  layer.dataset.phraseLight = '';
  layer.setAttribute('aria-hidden', 'true');
  const drawing = document.createElementNS(SVG, 'svg');
  const none = document.createElement('span');
  none.dataset.lightNone = '';
  none.textContent = 'Aucun objet à montrer dans la vue';
  let lit: Lit[] = [];
  let shown: string | undefined;
  let frame = 0, dwell = 0, back = 0;

  /** The corners of a box in the view, or nothing when part of it is behind the camera. */
  function cornersOf(box: LitBox, rect: DOMRect): Dot[] | undefined {
    const { edit } = lab.session();
    const { position: eye, target } = edit.cameraPose;
    const ahead = [0, 1, 2].map(axis => target[axis]! - eye[axis]!);
    const corners = boxCorners(box);
    if (corners.some(corner => corner.reduce((sum, value, axis) => sum + (value - eye[axis]!) * ahead[axis]!, 0) <= 0)) return undefined;
    return corners.map(corner => { const [x, y] = edit.project(corner); return [x - rect.left, y - rect.top] as const; });
  }
  /** Follows the camera; nothing is written while it rests. */
  let written = '';
  function place() {
    frame = requestAnimationFrame(place);
    const rect = stage.getBoundingClientRect();
    if (!rect.width) return;
    const seen = lit.map(item => item.boxes.flatMap(box => { const corners = cornersOf(box, rect); return corners ? [corners] : []; }));
    const next = seen.map(boxes => boxes.map(corners => corners.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(',')).join(';')).join('|');
    if (next === written) return;
    written = next;
    const taken: { x: number; y: number; w: number; h: number }[] = [];
    lit.forEach((item, index) => {
      const boxes = seen[index]!;
      const at = ([x, y]: Dot) => `${x.toFixed(1)} ${y.toFixed(1)}`;
      item.fill.setAttribute('d', boxes.map(hull).map(around => (around.length ? `M${around.map(at).join('L')}Z` : '')).join(''));
      item.edges.setAttribute('d', boxes.map(corners => BOX_EDGES.map(([a, b]) => `M${at(corners[a]!)}L${at(corners[b]!)}`).join('')).join(''));
      item.label.hidden = !boxes.length;
      if (!boxes.length) return;
      const corners = boxes.flat();
      // The name over the object, inside the view; a name that would cover another is left out.
      const w = item.label.offsetWidth, h = item.label.offsetHeight;
      const xs = corners.map(([x]) => x), ys = corners.map(([, y]) => y);
      const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
      if (right < 0 || left > rect.width || bottom < 0 || top > rect.height) { item.label.hidden = true; return; }
      const x = Math.max(2, Math.min(rect.width - w - 2, (left + right - w) / 2));
      const free = [top - h - 4, bottom + 4].map(y => Math.max(2, Math.min(rect.height - h - 2, y)))
        .find(y => !taken.some(other => x < other.x + other.w && other.x < x + w && y < other.y + other.h && other.y < y + h));
      if (free === undefined) { item.label.hidden = true; return; }
      taken.push({ x, y: free, w, h });
      item.label.style.transform = `translate(${x.toFixed(0)}px, ${free.toFixed(0)}px)`;
    });
  }
  /** Moves the view only when it does not show them: out of the picture, masked, or too small to tell. */
  function reveal() {
    const rect = stage.getBoundingClientRect();
    if (!lit.length || !rect.width || !lab.editor.editing) return;
    let largest = 0;
    const visible = lit.every(item => {
      const boxes = item.boxes.map(box => cornersOf(box, rect));
      if (boxes.includes(undefined) || lab.editor.previewMasked(item.id)) return false;
      const corners = boxes.flatMap(box => box!);
      const xs = corners.map(([x]) => x), ys = corners.map(([, y]) => y);
      const [x, y] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      largest = Math.max(largest, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      return x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
    });
    if (visible && largest >= rect.height * TINY) return;
    const { fov } = lab.session().edit.cameraPose;
    const narrow = Math.min(fov, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * rect.width / rect.height) * 180 / Math.PI);
    aim({ ids: lit.map(item => item.id), ...framing(lit.flatMap(item => item.boxes), narrow) });
  }
  function clear() {
    cancelAnimationFrame(frame);
    clearTimeout(dwell);
    layer.remove();
    lit = [];
    written = '';
    delete layer.dataset.lit;
  }
  /** Lights the objects of a line; none: the view goes back to what it showed. */
  function light(line?: SpokenLine) {
    const room = lab.editor.editing ? lab.editor.document : undefined;
    const key = line && room ? `${line.system}:${line.key}` : undefined;
    if (key === shown) return;
    shown = key;
    clear();
    clearTimeout(back);
    if (!line || !room) {
      // From one sentence to the next the pointer crosses a gap: the view waits before going back.
      back = window.setTimeout(() => aim(), DWELL);
      return;
    }
    const entities = new Map(room.entities.map(item => [item.id, item]));
    drawing.replaceChildren();
    layer.replaceChildren(drawing);
    lit = [...phraseObjects(room, line)].map(([id, role]: [string, PhraseRole]) => {
      const entity = entities.get(id)!;
      const group = document.createElementNS(SVG, 'g');
      group.dataset.role = role;
      group.dataset.lightObject = id;
      const fill = document.createElementNS(SVG, 'path');
      fill.dataset.fill = '';
      const edges = document.createElementNS(SVG, 'path');
      group.append(fill, edges);
      drawing.append(group);
      const label = document.createElement('span');
      label.dataset.role = role;
      label.textContent = entity.label;
      layer.append(label);
      // A zone over a room of several rectangles: each of its boxes, not the one round them all.
      return { id, boxes: entity.mechanism?.type === 'zone' ? entityBoxes(entity) : [worldBox(entity)], fill, edges, label };
    });
    if (!lit.length) layer.append(none);
    layer.dataset.lit = key;
    stage.append(layer);
    if (!lit.length) { back = window.setTimeout(() => aim(), DWELL); return; }
    place();
    dwell = window.setTimeout(reveal, DWELL);
  }
  return {
    light,
    /** The atelier closes, or the level plays: at once, without waiting. */
    end() { light(); clearTimeout(back); aim(); },
  };
}
