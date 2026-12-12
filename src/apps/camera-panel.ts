import type { Mechanism } from '../content/room';
import { coneColour } from '../content/camera-aim';

/*
 * The two drawings of a surveillance camera in the inspector (lot CM-1, greg 2026-12-12): seen
 * from above, its range and its sweep left and right (the white handle aims the middle and sets
 * the range, the amber ones set how far it sweeps); seen from the side, how far down it looks
 * (white handle) and, when it follows R-01, how far up and down it may turn (blue handles). A
 * fixed camera (no sweep) is aimed with the same handles. A drag redraws the drawing; the room
 * changes once, on release.
 */

type Camera = Extract<Mechanism, { type: 'security-camera' }>;
export type CameraPatch = Partial<Pick<Camera, 'yaw' | 'pitch' | 'sweep' | 'range' | 'tilt'>>;

const NS = 'http://www.w3.org/2000/svg';
const W = 220;
const H = 150;
/** Radius of the range, in pixels: on a log scale, 0,5 m and 20 m both readable, 4 m at two thirds. */
const MIN_R = 20;
const MAX_R = 128;
const radiusOf = (range: number) => MIN_R + (MAX_R - MIN_R) * Math.log(range / 0.5) / Math.log(40);
const rangeOf = (radius: number) => Math.round(Math.max(0.5, Math.min(20, 0.5 * 40 ** ((radius - MIN_R) / (MAX_R - MIN_R)))) * 10) / 10;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const deg = (radians: number) => Math.round(radians * 180 / Math.PI);
const metres = (value: number) => `${String(Math.round(value * 10) / 10).replace('.', ',')} m`;

function svg(label: string) {
  const root = document.createElementNS(NS, 'svg');
  root.setAttribute('viewBox', `0 0 ${W} ${H}`);
  root.setAttribute('class', 'camera-diagram');
  root.setAttribute('role', 'img');
  root.setAttribute('aria-label', label);
  return root;
}
function node<K extends keyof SVGElementTagNameMap>(parent: SVGElement, tag: K, attributes: Record<string, string | number>) {
  const element = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  parent.append(element);
  return element;
}
/** A pie slice from angle `from` to `to` (radians, in the drawing's own sense), radius r. */
function slice(cx: number, cy: number, r: number, from: number, to: number, point: (angle: number, radius: number) => readonly [number, number]) {
  if (to - from >= 2 * Math.PI - 1e-3) return `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
  const steps = Math.max(2, Math.ceil((to - from) * 16));
  const points = Array.from({ length: steps + 1 }, (_, i) => point(from + (to - from) * i / steps, r).join(' '));
  return `M ${cx} ${cy} L ${points.join(' L ')} Z`;
}

/** Drags a handle: `move` gets the pointer in the drawing's coordinates; `done` once released. */
function draggable(root: SVGSVGElement, handle: SVGElement, move: (x: number, y: number) => void, done: () => void) {
  handle.addEventListener('pointerdown', event => {
    event.preventDefault();
    handle.setPointerCapture?.(event.pointerId);
    const at = (pointer: PointerEvent) => {
      const box = root.getBoundingClientRect();
      move((pointer.clientX - box.left) * W / box.width, (pointer.clientY - box.top) * H / box.height);
    };
    const moved = (pointer: PointerEvent) => at(pointer);
    const up = (pointer: PointerEvent) => {
      at(pointer);
      handle.removeEventListener('pointermove', moved);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      done();
    };
    handle.addEventListener('pointermove', moved);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });
}

/**
 * The drawings of a camera. `height`: its lens above the floor (metres), for the side view;
 * `apply`: the change, once a handle is released (a key `undefined` removes an optional field).
 */
export function cameraDiagrams(start: Camera, height: number, apply: (patch: CameraPatch) => void) {
  const camera: Camera = { ...start };
  const box = document.createElement('div');
  box.className = 'camera-diagrams';
  box.dataset.cameraDiagrams = '';
  const field = coneColour(camera);

  // ---- From above: the wall at the bottom, the camera's front up, its left on the left.
  const top = svg('Vue de dessus : portée, orientation et balayage gauche-droite');
  top.dataset.cameraTop = '';
  const cx = W / 2;
  const cy = H - 10;
  // Angle 0 is the camera's front (up); a positive angle turns to its left (+x of the room for a front +z).
  const topPoint = (angle: number, r: number) => [Math.round((cx - r * Math.sin(angle)) * 10) / 10, Math.round((cy - r * Math.cos(angle)) * 10) / 10] as const;
  node(top, 'rect', { x: 0, y: cy + 2, width: W, height: H - cy - 2, fill: '#3a444b' });
  const sweepTop = node(top, 'path', { fill: '#ffb020', 'fill-opacity': 0.16, stroke: '#ffb020', 'stroke-opacity': 0.7 });
  const fieldTop = node(top, 'path', { fill: field, 'fill-opacity': 0.28, stroke: 'none' });
  const middleTop = node(top, 'line', { stroke: '#f2f5f7', 'stroke-width': 1.5, x1: cx, y1: cy });
  node(top, 'rect', { x: cx - 6, y: cy - 6, width: 12, height: 8, rx: 2, fill: '#e8eef0' });
  const sweepHandles = [1, -1].map(side => {
    const handle = node(top, 'circle', { r: 6, fill: '#ffb020', stroke: '#1b252b', 'stroke-width': 1.5, class: 'camera-handle' });
    handle.dataset.cameraHandle = side > 0 ? 'sweep-left' : 'sweep-right';
    handle.append(Object.assign(document.createElementNS(NS, 'title'), { textContent: 'Glisser : jusqu’où elle balaie de part et d’autre (ramenée sur le trait blanc : caméra fixe)' }));
    return handle;
  });
  const aimHandle = node(top, 'circle', { r: 7, fill: '#f2f5f7', stroke: '#1b252b', 'stroke-width': 1.5, class: 'camera-handle' });
  aimHandle.dataset.cameraHandle = 'aim';
  aimHandle.append(Object.assign(document.createElementNS(NS, 'title'), { textContent: 'Glisser : où elle regarde (milieu du balayage) et sa portée' }));
  const rangeText = node(top, 'text', { 'font-size': 11, fill: '#f2f5f7', 'text-anchor': 'middle' });
  node(top, 'text', { x: 6, y: 14, 'font-size': 10, fill: '#9fb0ba' }).textContent = '← gauche';
  node(top, 'text', { x: W - 6, y: 14, 'font-size': 10, fill: '#9fb0ba', 'text-anchor': 'end' }).textContent = 'droite →';
  const topCaption = document.createElement('p');
  topCaption.className = 'camera-caption';
  topCaption.dataset.cameraTopCaption = '';

  // ---- From the side: the wall on the left, the floor at the camera's height, looking right.
  const side = svg('Vue de côté : inclinaison vers le bas et débattement haut-bas');
  side.dataset.cameraSide = '';
  const sx = 16;
  const sy = 28;
  const sidePoint = (angle: number, r: number) => [Math.round((sx + r * Math.cos(angle)) * 10) / 10, Math.round((sy + r * Math.sin(angle)) * 10) / 10] as const;
  node(side, 'rect', { x: 0, y: 0, width: sx - 6, height: H, fill: '#3a444b' });
  const floor = node(side, 'rect', { x: 0, width: W, fill: '#3a444b', 'fill-opacity': 0.6 });
  node(side, 'line', { x1: sx, y1: sy, x2: W, y2: sy, stroke: '#9fb0ba', 'stroke-dasharray': '3 4', 'stroke-width': 1 });
  const tiltArc = node(side, 'path', { fill: '#4cd9ff', 'fill-opacity': 0.12, stroke: '#4cd9ff', 'stroke-opacity': 0.8 });
  const fieldSide = node(side, 'path', { fill: field, 'fill-opacity': 0.28, stroke: 'none' });
  const middleSide = node(side, 'line', { stroke: '#f2f5f7', 'stroke-width': 1.5, x1: sx, y1: sy });
  node(side, 'rect', { x: sx - 6, y: sy - 5, width: 12, height: 10, rx: 2, fill: '#e8eef0' });
  const tiltHandles = [1, -1].map(sign => {
    const handle = node(side, 'circle', { r: 6, fill: '#4cd9ff', stroke: '#1b252b', 'stroke-width': 1.5, class: 'camera-handle' });
    handle.dataset.cameraHandle = sign > 0 ? 'tilt-down' : 'tilt-up';
    handle.append(Object.assign(document.createElementNS(NS, 'title'), { textContent: 'Glisser : jusqu’où elle peut lever ou baisser la tête en suivant R-01' }));
    return handle;
  });
  const pitchHandle = node(side, 'circle', { r: 7, fill: '#f2f5f7', stroke: '#1b252b', 'stroke-width': 1.5, class: 'camera-handle' });
  pitchHandle.dataset.cameraHandle = 'pitch';
  pitchHandle.append(Object.assign(document.createElementNS(NS, 'title'), { textContent: 'Glisser : inclinaison vers le bas (l’angle visé d’une caméra fixe)' }));
  const sideCaption = document.createElement('p');
  sideCaption.className = 'camera-caption';
  sideCaption.dataset.cameraSideCaption = '';
  const limit = document.createElement('label');
  limit.className = 'inline camera-limit';
  const limitBox = document.createElement('input');
  limitBox.type = 'checkbox';
  limitBox.dataset.cameraLimitTilt = '';
  limit.append(limitBox, ' Limiter le haut-bas quand elle suit R-01');
  limitBox.onchange = () => {
    camera.tilt = limitBox.checked ? 0.35 : undefined;
    draw();
    apply({ tilt: camera.tilt });
  };

  function draw() {
    const r = radiusOf(camera.range);
    const field = coneColour(camera);
    // From above: the sweep, the field at the middle, the handles.
    sweepTop.setAttribute('d', camera.sweep > 0 ? slice(cx, cy, r, camera.yaw - camera.sweep, camera.yaw + camera.sweep, topPoint) : '');
    fieldTop.setAttribute('fill', field);
    fieldTop.setAttribute('d', slice(cx, cy, r, camera.yaw - camera.halfAngle, camera.yaw + camera.halfAngle, topPoint));
    const [ax, ay] = topPoint(camera.yaw, r);
    middleTop.setAttribute('x2', String(ax));
    middleTop.setAttribute('y2', String(ay));
    aimHandle.setAttribute('cx', String(ax));
    aimHandle.setAttribute('cy', String(ay));
    sweepHandles.forEach((handle, index) => {
      const [hx, hy] = topPoint(camera.yaw + (index === 0 ? 1 : -1) * camera.sweep, r * 0.68);
      handle.setAttribute('cx', String(hx));
      handle.setAttribute('cy', String(hy));
    });
    const [tx, ty] = topPoint(camera.yaw, r + 12);
    rangeText.setAttribute('x', String(clamp(tx, 24, W - 24)));
    rangeText.setAttribute('y', String(clamp(ty + 4, 12, cy - 4)));
    rangeText.textContent = metres(camera.range);
    const turn = deg(camera.yaw);
    topCaption.textContent = `Portée ${metres(camera.range)} · regarde ${turn === 0 ? 'droit devant' : `${Math.abs(turn)}° à ${turn > 0 ? 'gauche' : 'droite'}`} · ${camera.sweep > 0 ? `balaie ±${deg(camera.sweep)}°` : 'fixe (pas de balayage)'}`;
    // From the side: the floor at its height, the field, the pitch, the tilt.
    const ppm = r / camera.range;
    const floorY = sy + height * ppm;
    floor.setAttribute('y', String(Math.min(H, floorY)));
    floor.setAttribute('height', String(Math.max(0, H - floorY)));
    fieldSide.setAttribute('fill', field);
    fieldSide.setAttribute('d', slice(sx, sy, r, camera.pitch - camera.halfAngle, camera.pitch + camera.halfAngle, sidePoint));
    const [px, py] = sidePoint(camera.pitch, r);
    middleSide.setAttribute('x2', String(px));
    middleSide.setAttribute('y2', String(py));
    pitchHandle.setAttribute('cx', String(px));
    pitchHandle.setAttribute('cy', String(py));
    const low = camera.tilt === undefined ? 0 : Math.max(0, camera.pitch - camera.tilt);
    const high = camera.tilt === undefined ? 1.4 : Math.min(1.4, camera.pitch + camera.tilt);
    tiltArc.setAttribute('d', camera.track ? slice(sx, sy, r * 0.62, low, high, sidePoint) : '');
    tiltHandles.forEach((handle, index) => {
      const [hx, hy] = sidePoint(index === 0 ? high : low, r * 0.62);
      handle.setAttribute('cx', String(hx));
      handle.setAttribute('cy', String(hy));
      handle.style.display = camera.track && camera.tilt !== undefined ? '' : 'none';
    });
    limit.hidden = !camera.track;
    limitBox.checked = camera.tilt !== undefined;
    // Where the middle of its aim meets the floor.
    const reach = camera.pitch > 0.01 ? height / Math.tan(camera.pitch) : Infinity;
    sideCaption.textContent = `Penchée de ${deg(camera.pitch)}° · ${reach <= camera.range ? `vise le sol à ${metres(reach)}` : 'ne vise pas le sol dans sa portée'}${camera.track ? ` · en suivant R-01 : ${deg(low)}° à ${deg(high)}°` : ''}`;
  }

  draggable(top, aimHandle, (x, y) => {
    camera.yaw = Math.round(clamp(Math.atan2(cx - x, cy - y), -1.6, 1.6) * 100) / 100;
    camera.range = rangeOf(Math.hypot(x - cx, y - cy));
    draw();
  }, () => apply({ yaw: camera.yaw, range: camera.range }));
  for (const handle of sweepHandles) draggable(top, handle, (x, y) => {
    const sweep = Math.abs(wrap(Math.atan2(cx - x, cy - y) - camera.yaw));
    camera.sweep = sweep < 0.12 ? 0 : Math.round(clamp(sweep, 0, 3) * 100) / 100;
    draw();
  }, () => apply({ sweep: camera.sweep }));
  draggable(side, pitchHandle, (x, y) => {
    camera.pitch = Math.round(clamp(Math.atan2(y - sy, x - sx), 0, 1.4) * 100) / 100;
    draw();
  }, () => apply({ pitch: camera.pitch }));
  for (const handle of tiltHandles) draggable(side, handle, (x, y) => {
    camera.tilt = Math.round(clamp(Math.abs(Math.atan2(y - sy, x - sx) - camera.pitch), 0, 1.4) * 100) / 100;
    draw();
  }, () => apply({ tilt: camera.tilt }));

  const heading = (text: string) => Object.assign(document.createElement('h4'), { textContent: text, className: 'camera-diagram-title' });
  box.append(heading('Vue de dessus'), top, topCaption, heading('Vue de côté'), side, sideCaption, limit);
  draw();
  return box;
}
