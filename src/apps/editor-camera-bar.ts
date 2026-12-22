import type { Room } from '../content/room';
import { EDITOR_LIMITS } from '../runtime/orbit-camera';
import type { startSession } from './session';
import { icon } from './icons';

type Session = ReturnType<typeof startSession>;
type Vec3 = [number, number, number];

/** Floor extent and height of a room, from its solids (walls, floor, ceiling). */
export function roomBounds(room: Pick<Room, 'entities'>) {
  const solids = room.entities.filter(entity => entity.solid);
  const list = solids.length ? solids : room.entities;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const { position, size } of list) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis]!, position[axis]! - size[axis]! / 2);
      max[axis] = Math.max(max[axis]!, position[axis]! + size[axis]! / 2);
    }
  }
  return {
    centre: [(min[0] + max[0]) / 2, 0, (min[2] + max[2]) / 2] as Vec3,
    width: max[0] - min[0], depth: max[2] - min[2], height: Math.max(1, max[1]),
  };
}

export type CameraPreset = 'plan' | 'three-quarter' | 'front' | 'robot' | 'back' | 'left' | 'right';

/** Yaw of the camera for each side view (0: from the south, looking north). */
const SIDE_YAW = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 } as const;

/** Orbit and focus of an editor view preset, framing the whole room (pure, tested). */
export function cameraPreset(room: Pick<Room, 'entities' | 'spawn'>, preset: CameraPreset) {
  const { centre, width, depth, height } = roomBounds(room);
  const span = Math.max(width, depth);
  const clamp = (value: number) => Math.min(EDITOR_LIMITS.maxDistance, Math.max(EDITOR_LIMITS.minDistance, value));
  switch (preset) {
    case 'plan':
      return { focus: centre, orbit: { yaw: 0, pitch: EDITOR_LIMITS.maxPitch, distance: clamp(span * 1.05 + 0.5), tilt: 0 } };
    case 'three-quarter':
      return { focus: [centre[0], 0.4, centre[2]] as Vec3, orbit: { yaw: 0.7, pitch: 0.75, distance: clamp(Math.hypot(width, depth) * 0.95 + 0.5), tilt: 0 } };
    case 'robot':
      return { focus: [room.spawn[0], room.spawn[1] + 0.3, room.spawn[2]] as Vec3, orbit: { yaw: 0, pitch: 0.55, distance: 2, tilt: 0 } };
    default: {
      // A side view: from the south (« Face »), east, north or west, the near wall cut away.
      const yaw = SIDE_YAW[preset];
      const along = preset === 'front' || preset === 'back' ? [depth, width] : [width, depth];
      return { focus: [centre[0], Math.min(1, height / 2), centre[2]] as Vec3, orbit: { yaw, pitch: 0.28, distance: clamp(along[0]! / 2 + along[1]! * 0.85 + 0.5), tilt: 0 } };
    }
  }
}

/** How much one click on a zoom button brings the camera closer (or further). */
export const ZOOM_STEP = 1.25;

/**
 * Distances the zoom slider spans for a room: from the closest view to half again the distance of
 * the overview (« Dessus », 3/4), so that the whole slider is useful whatever the room's size. The
 * wheel can still go further, up to the editor's limits.
 */
export function zoomRange(room: Pick<Room, 'entities' | 'spawn'>) {
  const far = Math.max(cameraPreset(room, 'plan').orbit.distance, cameraPreset(room, 'three-quarter').orbit.distance);
  const max = Math.min(EDITOR_LIMITS.maxDistance, Math.max(4, far * 1.5));
  return { min: EDITOR_LIMITS.minDistance, max };
}

/**
 * Slider position (0 at the bottom: farthest; 1 at the top: closest) ↔ camera distance. The scale is
 * logarithmic: each step changes the distance by the same ratio, fine close up and quick far away.
 */
export function zoomToSlider(distance: number, range: { min: number; max: number }) {
  const clamped = Math.min(range.max, Math.max(range.min, distance));
  return 1 - Math.log(clamped / range.min) / Math.log(range.max / range.min);
}
export function sliderToZoom(position: number, range: { min: number; max: number }) {
  return range.min * (range.max / range.min) ** (1 - Math.min(1, Math.max(0, position)));
}

/** A face of the cube: the view it aligns to, its accessible name and its label. */
export interface CubeFace { readonly view: string; readonly name: string; readonly label: string }

/** The room's cube faces: the plan from above and the four cardinal sides. */
const ROOM_FACES: readonly CubeFace[] = [
  { view: 'plan', name: 'Dessus', label: 'Dessus' },
  { view: 'front', name: 'Face', label: 'Sud' },
  { view: 'right', name: 'Vue de l’est', label: 'Est' },
  { view: 'back', name: 'Vue du nord', label: 'Nord' },
  { view: 'left', name: 'Vue de l’ouest', label: 'Ouest' },
];
/** Place of each face on the cube, in the order top, front, right, back, left, bottom. */
const PLACES = ['rotateX(90deg)', 'rotateY(0deg)', 'rotateY(90deg)', 'rotateY(180deg)', 'rotateY(-90deg)', 'rotateX(-90deg)'];

/**
 * What the navigation widget drives: an orbit camera (yaw 0: from +Z, looking towards −Z) around
 * a point, whatever draws it — the room's session or the Meshs atelier's view.
 */
export interface CameraBarPort {
  orbit(): { yaw: number; pitch: number; distance: number };
  /** Changes part of the orbit (a drag on the cube changes yaw and pitch, the zoom the distance). */
  setOrbit(patch: Partial<{ yaw: number; pitch: number; distance: number }>): void;
  /** The point the camera turns around (its height is the « Hauteur » slider). */
  focusPoint(): readonly [number, number, number] | undefined;
  focus(point: [number, number, number]): void;
  /** A click on a face: look from that side, framing what is edited. */
  preset(view: string): void;
  /** Span of the zoom slider and top of the height slider; undefined before anything is known. */
  bounds(): { zoom: { min: number; max: number }; height: number } | undefined;
  readonly limits: { readonly minPitch: number; readonly maxPitch: number; readonly minDistance: number; readonly maxDistance: number };
}

/**
 * Navigation widget of the editors, over the 3D view (bottom right): a cube that turns with the
 * camera (click a face to look from that side, drag it to orbit), the zoom on its left (up: closest)
 * and the height of the camera on its right (up: higher). Mouse and keyboard stay available in the
 * view: left drag (on empty space) or middle drag turns, right drag or Shift+drag or arrows slide,
 * wheel zooms. The same
 * widget serves the rooms (`mountEditorCameraBar`) and the Meshs atelier (docs/53 § 5.3).
 */
export function mountCameraBar(stage: HTMLElement, port: CameraBarPort, options: { faces?: readonly CubeFace[]; bottom?: CubeFace; heightName?: string; heightStep?: number } = {}) {
  const faces = options.faces ?? ROOM_FACES;
  const bar = document.createElement('div');
  bar.className = 'editor-camera';
  bar.hidden = true;
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Vue de l’éditeur');
  const heightName = options.heightName ?? 'sol → plafond';
  const bottom = options.bottom
    ? `<button type="button" class="view-cube-face view-cube-bottom" data-view="${options.bottom.view}" aria-label="${options.bottom.name}" style="transform: ${PLACES[5]} translateZ(var(--cube-half))">${options.bottom.label}</button>`
    : '<span class="view-cube-face view-cube-bottom" aria-hidden="true"></span>';
  // The zoom slider reads « closer » upwards; its range follows what is edited. The buttons at
  // both ends of each slider move it one step without dragging it.
  bar.innerHTML = `
    <div class="view-slider" title="Zoom : vers le haut, la caméra se rapproche (molette dans la vue)">
      <button type="button" class="view-slider-end has-icon" data-view-step="zoom-in" aria-label="Rapprocher" title="Rapprocher">${icon('zoomIn')}</button>
      <input data-view-zoom type="range" aria-label="Zoom" min="0" max="1" step="0.005">
      <button type="button" class="view-slider-end has-icon" data-view-step="zoom-out" aria-label="Éloigner" title="Éloigner">${icon('zoomOut')}</button>
    </div>
    <div class="view-cube-wrap" title="Glisser : tourner autour ; clic sur une face : voir de ce côté">
      <div class="view-cube" data-view-cube>
        ${faces.map((face, index) => `<button type="button" class="view-cube-face" data-view="${face.view}" aria-label="${face.name}" style="transform: ${PLACES[index]} translateZ(var(--cube-half))">${face.label}</button>`).join('')}
        ${bottom}
        <span class="view-cube-axis" data-view-axis="x" aria-hidden="true">X</span>
        <span class="view-cube-axis" data-view-axis="y" aria-hidden="true">Y</span>
        <span class="view-cube-axis" data-view-axis="z" aria-hidden="true">Z</span>
      </div>
    </div>
    <div class="view-slider" title="Hauteur de la caméra : vers le haut, elle s’élève (${heightName})">
      <button type="button" class="view-slider-end has-icon" data-view-step="up" aria-label="Monter la caméra" title="Monter la caméra">${icon('up')}</button>
      <input data-view-height type="range" aria-label="Hauteur de la caméra" min="0" max="4" step="${options.heightStep ?? 0.05}">
      <button type="button" class="view-slider-end has-icon" data-view-step="down" aria-label="Descendre la caméra" title="Descendre la caméra">${icon('down')}</button>
    </div>`;
  stage.append(bar);
  const cube = bar.querySelector<HTMLElement>('[data-view-cube]')!;
  const height = bar.querySelector<HTMLInputElement>('[data-view-height]')!;
  const zoom = bar.querySelector<HTMLInputElement>('[data-view-zoom]')!;
  const { limits } = port;
  /** Distances of the zoom slider (the limits before anything is known). */
  let range: { min: number; max: number } = { min: limits.minDistance, max: limits.maxDistance };
  const clampDistance = (distance: number) => Math.min(limits.maxDistance, Math.max(limits.minDistance, distance));
  const clampPitch = (pitch: number) => Math.min(limits.maxPitch, Math.max(limits.minPitch, pitch));

  // A style or a slider is only touched when what it shows changes.
  let turned = '';
  const set = (input: HTMLInputElement, key: 'value' | 'max', text: string) => {
    if (input[key] !== text) input[key] = text;
  };
  function sync() {
    if (bar.hidden) return;
    const { yaw, pitch, distance } = port.orbit();
    // The cube shows the scene as the camera sees it: its front face ahead at yaw 0.
    const turn = `rotateX(${-pitch}rad) rotateY(${-yaw}rad)`;
    if (turn !== turned) cube.style.transform = turned = turn;
    const bounds = port.bounds();
    if (bounds) {
      range = bounds.zoom;
      set(height, 'max', String(bounds.height.toFixed(2)));
    }
    set(zoom, 'value', zoomToSlider(distance, range).toFixed(3));
    const focus = port.focusPoint();
    if (focus) set(height, 'value', String(focus[1]));
  }
  // Several view events in one frame (a drag sends a move per sample) make one update.
  let pending: number | undefined;
  function later() {
    pending ??= requestAnimationFrame(() => {
      pending = undefined;
      sync();
    });
  }

  function preset(view: string) {
    port.preset(view);
    sync();
  }
  // A click on a face aligns the view; a drag on the cube turns around the point looked at.
  let drag: { pointer: number; x: number; y: number; moved: boolean; face?: HTMLElement } | undefined;
  cube.addEventListener('pointerdown', event => {
    // The face is read now: once the pointer is captured, events target the cube itself.
    const face = (event.target as HTMLElement).closest<HTMLElement>('[data-view]') ?? undefined;
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false, face };
    cube.setPointerCapture(event.pointerId);
  });
  cube.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const orbit = port.orbit();
    port.setOrbit({ yaw: orbit.yaw - dx * 0.012, pitch: clampPitch(orbit.pitch + dy * 0.012) });
    sync();
  });
  cube.addEventListener('pointerup', () => {
    const ended = drag;
    drag = undefined;
    if (ended && !ended.moved && ended.face) preset(ended.face.dataset.view!);
  });
  // Keyboard and tests: the faces are buttons (Enter or a click without drag).
  for (const button of bar.querySelectorAll<HTMLButtonElement>('button[data-view]')) {
    button.addEventListener('click', event => {
      if (event.detail === 0 || !button.classList.contains('view-cube-face')) preset(button.dataset.view!);
    });
  }
  zoom.oninput = () => port.setOrbit({ distance: sliderToZoom(zoom.valueAsNumber, range) });
  const lift = (value: number) => {
    const focus = port.focusPoint();
    if (focus) port.focus([focus[0], Math.min(Number(height.max), Math.max(0, value)), focus[2]]);
  };
  height.oninput = () => lift(height.valueAsNumber);
  // The + / − buttons: one step of zoom (a ratio, like the wheel) or a tenth of the height.
  for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-view-step]')) {
    button.onclick = () => {
      const step = button.dataset.viewStep;
      if (step === 'zoom-in' || step === 'zoom-out') {
        const factor = step === 'zoom-in' ? 1 / ZOOM_STEP : ZOOM_STEP;
        port.setOrbit({ distance: clampDistance(port.orbit().distance * factor) });
      } else {
        const focus = port.focusPoint();
        if (focus) lift(focus[1] + (step === 'up' ? 1 : -1) * Math.max(0.01, Number(height.max) / 10));
      }
      sync();
    };
  }
  // Mouse and keyboard changes in the view turn the cube and move the sliders too.
  // The listeners live on the stage, which outlives the widget: they leave with it.
  const mounted = new AbortController();
  for (const type of ['pointerup', 'pointermove', 'wheel', 'keyup'] as const) {
    stage.addEventListener(type, event => {
      if (type === 'pointermove' && !(event as PointerEvent).buttons) return;
      later();
    }, { passive: true, signal: mounted.signal });
  }

  return {
    element: bar,
    show(visible: boolean) {
      bar.hidden = !visible;
      sync();
    },
    sync,
    dispose() {
      mounted.abort();
      if (pending !== undefined) cancelAnimationFrame(pending);
      bar.remove();
    },
  };
}

/** The navigation widget of the room editor: the session's orbit camera, framing the room. */
export function mountEditorCameraBar(stage: HTMLElement, session: () => Session, room: () => Room | undefined, storey: () => { readonly elevation: number; shows(id: string): boolean } | undefined = () => undefined) {
  return mountCameraBar(stage, {
    orbit: () => session().orbit,
    setOrbit(patch) {
      const live = session();
      // Turning the cube levels the view (no upward look left from the robot's camera).
      live.orbit = { ...live.orbit, ...patch, ...('yaw' in patch || 'pitch' in patch ? { tilt: 0 } : {}) };
    },
    focusPoint: () => session().edit.focusPoint,
    focus: point => session().edit.focus(point),
    preset(view) {
      const current = room();
      if (!current) return;
      // One storey shown alone: the view frames it, and stays on its floor.
      const alone = storey();
      const { focus, orbit } = cameraPreset(alone ? { spawn: current.spawn, entities: current.entities.filter(item => alone.shows(item.id)) } : current, view as CameraPreset);
      if (alone && view !== 'robot') focus[1] = Math.min(focus[1], 1) + alone.elevation;
      const live = session();
      live.edit.focus(focus);
      live.orbit = orbit;
    },
    bounds() {
      const current = room();
      return current ? { zoom: zoomRange(current), height: roomBounds(current).height } : undefined;
    },
    limits: EDITOR_LIMITS,
  });
}
