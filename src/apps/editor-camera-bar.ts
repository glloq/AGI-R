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

/** The cube faces: the view they align to, their name, and their place on the cube. */
const FACES = [
  { view: 'plan', name: 'Dessus', label: 'Dessus', transform: 'rotateX(90deg)' },
  { view: 'front', name: 'Face', label: 'Sud', transform: 'rotateY(0deg)' },
  { view: 'right', name: 'Vue de l’est', label: 'Est', transform: 'rotateY(90deg)' },
  { view: 'back', name: 'Vue du nord', label: 'Nord', transform: 'rotateY(180deg)' },
  { view: 'left', name: 'Vue de l’ouest', label: 'Ouest', transform: 'rotateY(-90deg)' },
] as const;

/**
 * Navigation widget of the editor, over the 3D view: a cube that turns with the camera (click a
 * face to look from that side, drag it to orbit), arrows to turn by 45° and tilt, zoom and the
 * height of the point looked at, the overview and the robot start. Mouse and keyboard stay
 * available in the view: left drag turns, right/middle drag or Shift+drag or arrows slide, wheel
 * zooms.
 */
export function mountEditorCameraBar(stage: HTMLElement, session: () => Session, room: () => Room | undefined) {
  const bar = document.createElement('div');
  bar.className = 'editor-camera';
  bar.hidden = true;
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Vue de l’éditeur');
  bar.innerHTML = `
    <div class="view-cube-wrap" title="Glisser : tourner autour ; clic sur une face : voir de ce côté">
      <div class="view-cube" data-view-cube>
        ${FACES.map(face => `<button type="button" class="view-cube-face" data-view="${face.view}" aria-label="${face.name}" style="transform: ${face.transform} translateZ(var(--cube-half))">${face.label}</button>`).join('')}
        <span class="view-cube-face view-cube-bottom" aria-hidden="true"></span>
      </div>
    </div>
    <div class="view-orbit">
      <button type="button" data-orbit="left" aria-label="Tourner la vue à gauche" title="Tourner de 45° à gauche">${icon('orbitLeft')}</button>
      <button type="button" data-orbit="up" aria-label="Incliner vers le haut" title="Voir davantage par-dessus">${icon('up')}</button>
      <button type="button" data-orbit="right" aria-label="Tourner la vue à droite" title="Tourner de 45° à droite">${icon('orbitRight')}</button>
      <button type="button" data-view="three-quarter" aria-label="Vue d’ensemble" title="Vue d’ensemble en trois-quarts">${icon('overview')}</button>
      <button type="button" data-orbit="down" aria-label="Incliner vers l’horizon" title="Voir davantage de côté">${icon('down')}</button>
      <button type="button" data-view="robot" aria-label="Robot" title="Autour du départ du robot">${icon('robot')}</button>
    </div>
    <label class="view-slider" title="Distance de la caméra (molette dans la vue)">
      <span class="view-slider-end" aria-hidden="true">${icon('zoomIn')}</span>
      <input data-view-distance type="range" aria-label="Distance" min="${EDITOR_LIMITS.minDistance}" max="${EDITOR_LIMITS.maxDistance}" step="0.1">
      <span class="view-slider-end" aria-hidden="true">${icon('zoomOut')}</span>
    </label>
    <label class="view-slider" title="Hauteur du point regardé (sol → plafond)">
      <span class="view-slider-end" aria-hidden="true">${icon('down')}</span>
      <input data-view-height type="range" aria-label="Hauteur" min="0" max="4" step="0.05">
      <span class="view-slider-end" aria-hidden="true">${icon('up')}</span>
    </label>`;
  stage.append(bar);
  const cube = bar.querySelector<HTMLElement>('[data-view-cube]')!;
  const height = bar.querySelector<HTMLInputElement>('[data-view-height]')!;
  const distance = bar.querySelector<HTMLInputElement>('[data-view-distance]')!;
  const clampPitch = (pitch: number) => Math.min(EDITOR_LIMITS.maxPitch, Math.max(EDITOR_LIMITS.minPitch, pitch));

  function sync() {
    if (bar.hidden) return;
    const current = session();
    const { yaw, pitch } = current.orbit;
    // The cube shows the room as the camera sees it: its south face in front at yaw 0.
    cube.style.transform = `rotateX(${-pitch}rad) rotateY(${-yaw}rad)`;
    distance.value = String(current.orbit.distance);
    const focus = current.edit.focusPoint;
    if (focus) height.value = String(focus[1]);
    const bounds = room();
    if (bounds) height.max = String(roomBounds(bounds).height.toFixed(2));
  }

  function preset(view: CameraPreset) {
    const current = room();
    if (!current) return;
    const { focus, orbit } = cameraPreset(current, view);
    const live = session();
    live.edit.focus(focus);
    live.orbit = orbit;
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
    const live = session();
    live.orbit = { ...live.orbit, yaw: live.orbit.yaw - dx * 0.012, pitch: clampPitch(live.orbit.pitch + dy * 0.012), tilt: 0 };
    sync();
  });
  cube.addEventListener('pointerup', () => {
    const ended = drag;
    drag = undefined;
    if (ended && !ended.moved && ended.face) preset(ended.face.dataset.view as CameraPreset);
  });
  // Keyboard and tests: the faces are buttons (Enter or a click without drag).
  for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-view]')) {
    button.addEventListener('click', event => {
      if (event.detail === 0 || !button.classList.contains('view-cube-face')) preset(button.dataset.view as CameraPreset);
    });
  }
  for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-orbit]')) {
    button.onclick = () => {
      const live = session();
      const { yaw, pitch } = live.orbit;
      const step = { left: [Math.PI / 4, 0], right: [-Math.PI / 4, 0], up: [0, 0.25], down: [0, -0.25] }[button.dataset.orbit as 'left'];
      live.orbit = { ...live.orbit, yaw: yaw + step![0]!, pitch: clampPitch(pitch + step![1]!), tilt: 0 };
      sync();
    };
  }
  distance.oninput = () => { const live = session(); live.orbit = { ...live.orbit, distance: distance.valueAsNumber }; };
  height.oninput = () => {
    const live = session();
    const focus = live.edit.focusPoint;
    if (focus) live.edit.focus([focus[0], height.valueAsNumber, focus[2]]);
  };
  // Mouse and keyboard changes in the view turn the cube and move the sliders too.
  for (const type of ['pointerup', 'pointermove', 'wheel', 'keyup'] as const) {
    stage.addEventListener(type, event => {
      if (type === 'pointermove' && !(event as PointerEvent).buttons) return;
      requestAnimationFrame(sync);
    }, { passive: true });
  }

  return {
    show(visible: boolean) {
      bar.hidden = !visible;
      sync();
    },
    sync,
    dispose() { bar.remove(); },
  };
}
