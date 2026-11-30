import type { Room } from '../content/room';
import { EDITOR_LIMITS } from '../runtime/orbit-camera';
import type { startSession } from './session';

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

export type CameraPreset = 'plan' | 'three-quarter' | 'front' | 'robot';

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
    case 'front':
      return { focus: [centre[0], Math.min(1, height / 2), centre[2]] as Vec3, orbit: { yaw: 0, pitch: 0.28, distance: clamp(depth / 2 + width * 0.85 + 0.5), tilt: 0 } };
    case 'robot':
      return { focus: [room.spawn[0], room.spawn[1] + 0.3, room.spawn[2]] as Vec3, orbit: { yaw: 0, pitch: 0.55, distance: 2, tilt: 0 } };
  }
}

/**
 * View bar of the editor, over the 3D view: presets (plan, 3/4, front, robot start) and three
 * sliders — viewing angle, height of the point looked at, distance. Mouse and keyboard stay
 * available: left drag turns, right/middle drag or Shift+drag or arrows slide, wheel zooms.
 */
export function mountEditorCameraBar(stage: HTMLElement, session: () => Session, room: () => Room | undefined) {
  const bar = document.createElement('div');
  bar.className = 'editor-camera';
  bar.hidden = true;
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Vue de l’éditeur');
  bar.innerHTML = `
    <span class="editor-camera-presets">
      <button type="button" data-view="plan" title="Plan vu de dessus, sans plafond">Dessus</button>
      <button type="button" data-view="three-quarter" title="Vue d’ensemble en trois-quarts">¾</button>
      <button type="button" data-view="front" title="Vue de face, murs proches masqués">Face</button>
      <button type="button" data-view="robot" title="Autour du départ du robot">Robot</button>
    </span>
    <label>Angle <input data-view-angle type="range" min="0" max="${EDITOR_LIMITS.maxPitch}" step="0.01"></label>
    <label>Hauteur <input data-view-height type="range" min="0" max="4" step="0.05"></label>
    <label>Distance <input data-view-distance type="range" min="${EDITOR_LIMITS.minDistance}" max="${EDITOR_LIMITS.maxDistance}" step="0.1"></label>`;
  stage.append(bar);
  const angle = bar.querySelector<HTMLInputElement>('[data-view-angle]')!;
  const height = bar.querySelector<HTMLInputElement>('[data-view-height]')!;
  const distance = bar.querySelector<HTMLInputElement>('[data-view-distance]')!;

  function sync() {
    if (bar.hidden) return;
    const current = session();
    angle.value = String(current.orbit.pitch);
    distance.value = String(current.orbit.distance);
    const focus = current.edit.focusPoint;
    if (focus) height.value = String(focus[1]);
    const bounds = room();
    if (bounds) height.max = String(roomBounds(bounds).height.toFixed(2));
  }

  for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-view]')) {
    button.onclick = () => {
      const current = room();
      if (!current) return;
      const { focus, orbit } = cameraPreset(current, button.dataset.view as CameraPreset);
      const live = session();
      live.edit.focus(focus);
      live.orbit = orbit;
      sync();
    };
  }
  angle.oninput = () => { const live = session(); live.orbit = { ...live.orbit, pitch: angle.valueAsNumber, tilt: 0 }; };
  distance.oninput = () => { const live = session(); live.orbit = { ...live.orbit, distance: distance.valueAsNumber }; };
  height.oninput = () => {
    const live = session();
    const focus = live.edit.focusPoint;
    if (focus) live.edit.focus([focus[0], height.valueAsNumber, focus[2]]);
  };
  // Mouse and keyboard changes move the sliders too.
  for (const type of ['pointerup', 'wheel', 'keyup'] as const) stage.addEventListener(type, () => requestAnimationFrame(sync), { passive: true });

  return {
    show(visible: boolean) {
      bar.hidden = !visible;
      sync();
    },
    sync,
    dispose() { bar.remove(); },
  };
}
