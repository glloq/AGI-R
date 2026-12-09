import type { CapabilityStatus } from '../content/level-settings';
import { icon } from './icons';

/** Narrowest and widest lens of the robot camera (vertical field of view, degrees). */
export const LENS = { min: 12, max: 65 } as const;

export type PhotoSlotId = 'last' | 'memory';

export interface RobotViewState {
  readonly firstPerson: boolean;
  /** The photo frame on screen (CSS pixels of the view): the photo column stands on its right. */
  readonly frame: { x: number; y: number; width: number; height: number };
  readonly zoom: number;
  readonly projecting: boolean;
  /** Pictures of the two photo slots (data URLs), when they hold one. */
  readonly last?: string;
  readonly memory?: string;
  /** The slot whose picture the projector shows. */
  readonly selected: PhotoSlotId;
  /** The robot carries a photo floppy that is not write-protected: the last photo can be recorded. */
  readonly canMemorize: boolean;
  /** The active photo floppy, if the robot carries one: its label, rank and protection. */
  readonly disk?: { readonly label: string; readonly index: number; readonly count: number; readonly protected: boolean };
  /** Whether the last photo, or the floppy's photo, can go back to the one before. */
  readonly undo: { readonly last: boolean; readonly memory: boolean };
  /** Corrections of the projected picture (keystone across and up, mirrors). */
  readonly keystone: readonly [number, number];
  readonly flip: readonly [boolean, boolean];
  /** Capabilities of the level (docs/30): each control shows as `controlPresence` says. */
  readonly camera: ControlPresence;
  readonly zoomable: ControlPresence;
  readonly projector: ControlPresence;
  /** Head aim relative to the body (yaw, pitch, roll, radians) and the limits of the robot's mode. */
  readonly aim: readonly [number, number, number];
  readonly limits: { readonly yaw: number; readonly pitch: number; readonly down?: number };
}

export interface RobotViewActions {
  shoot(): void;
  zoom(fov: number): void;
  toggleProjector(): void;
  lean(direction: -1 | 0 | 1): void;
  select(slot: PhotoSlotId): void;
  memorize(): void;
  /** Brings back the photo before the last one (camera or floppy). */
  undo(slot: PhotoSlotId): void;
  /** Next carried photo floppy. */
  nextDisk(): void;
  /** Keystone step (axis 0: across, 1: up; ±1), mirror (axis), or back to the plain picture. */
  keystone(axis: 0 | 1, direction: -1 | 1): void;
  flip(axis: 0 | 1): void;
  resetProjection(): void;
}

/** Zoom of the lens as the slider shows it (×1: the default lens of 52°). */
const magnification = (fov: number) => 52 / fov;
const zoomFraction = (fov: number) => (LENS.max - fov) / (LENS.max - LENS.min);

/**
 * How a control of the robot view shows (greg, 2026-12-09): hidden when the level forbids its
 * capability, or has not given it yet; greyed with a padlock when the player knows it but cannot
 * use it now (module to install, broken down, cut off); usable otherwise. A capability the level
 * leaves at the engine default stays usable, so its control shows (older levels keep their photos).
 */
export type ControlPresence = 'ready' | 'locked' | 'hidden';
export function controlPresence(status: CapabilityStatus, known: boolean, byDefault = false): ControlPresence {
  if (status === 'off' || (!known && !byDefault)) return 'hidden';
  return status === 'ready' ? 'ready' : 'locked';
}

/** Size of the head dial (CSS pixels of its view box) and radius of its sight cone. */
const DIAL = { size: 64, cone: 26 } as const;
const deg = (radians: number) => Math.round(radians * 180 / Math.PI);

/**
 * Robot view controls (docs/26, docs/69): on the right of the photo frame, a column with the
 * shutter, the vertical zoom slider and the projector switch, each shown only when the level gives
 * its capability (`controlPresence`); at the top centre, the head dial: the body seen from above,
 * the head's sight cone turned as the head is, its travel in the mode, with the lean keys beside.
 * The two photo slots stay at the top right in both views: the last photo, and behind it, a little
 * to the right and lower, the photo kept in the red photo memory. A click on one projects it.
 */
export function mountRobotViewHud(host: HTMLElement, actions: RobotViewActions) {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, html = '') => {
    const node = Object.assign(document.createElement(tag), props);
    if (html) node.innerHTML = html;
    return node;
  };
  const right = el('div', { className: 'robot-view-controls robot-view-right', hidden: true });
  const shutter = el('button', { type: 'button', className: 'robot-shutter has-icon', title: 'Prendre la photo (E)', ariaLabel: 'Prendre la photo' }, icon('camera'));
  shutter.dataset.robotShutter = '';
  // Zoom: a vertical slider, the strongest lens at the top.
  const slider = el('div', { className: 'zoom-slider', tabIndex: 0, title: 'Zoom (molette, + / −)' });
  slider.setAttribute('role', 'slider');
  slider.setAttribute('aria-label', 'Zoom de la caméra');
  slider.setAttribute('aria-orientation', 'vertical');
  slider.setAttribute('aria-valuemin', '0');
  slider.setAttribute('aria-valuemax', '100');
  slider.dataset.robotZoom = '';
  const rail = el('span', { className: 'zoom-rail' });
  const fill = el('span', { className: 'zoom-fill' });
  const knob = el('span', { className: 'zoom-knob' });
  const value = el('output', { className: 'zoom-value' });
  rail.append(fill, knob);
  slider.append(
    el('span', { className: 'zoom-tick zoom-tick-max', textContent: `×${magnification(LENS.min).toFixed(0)}` }), rail,
    el('span', { className: 'zoom-tick zoom-tick-min', textContent: `×${magnification(LENS.max).toFixed(1).replace('.', ',')}` }), value);
  const projector = el('button', { type: 'button', className: 'robot-projector has-icon', title: 'Projecteur (P) : projette la photo choisie en haut à droite', ariaLabel: 'Projecteur' }, icon('projector'));
  projector.dataset.robotProjector = '';
  const padlock = () => el('span', { className: 'control-lock', ariaHidden: 'true' }, icon('lock'));
  shutter.append(padlock());
  projector.append(padlock());
  slider.append(padlock());
  // Projection corrections, while the projector is on: keystone, mirrors, plain picture.
  const adjust = el('div', { className: 'projection-adjust', hidden: true });
  adjust.setAttribute('role', 'group');
  adjust.setAttribute('aria-label', 'Réglages de la projection');
  const tool = (label: string, name: Parameters<typeof icon>[0], data: string, run: () => void) => {
    const button = el('button', { type: 'button', className: 'icon-button has-icon', title: label, ariaLabel: label }, icon(name));
    button.dataset.projectionAdjust = data;
    button.onclick = run;
    return button;
  };
  const keystoneOut = el('output', { className: 'projection-values' });
  adjust.append(
    tool('Trapèze : agrandir le côté gauche', 'keystoneLeft', 'left', () => actions.keystone(0, -1)),
    tool('Trapèze : agrandir le côté droit', 'keystoneRight', 'right', () => actions.keystone(0, 1)),
    tool('Trapèze : élargir le haut', 'keystoneTop', 'top', () => actions.keystone(1, -1)),
    tool('Trapèze : élargir le bas', 'keystoneBottom', 'bottom', () => actions.keystone(1, 1)),
    tool('Miroir gauche-droite', 'flipH', 'flip-h', () => actions.flip(0)),
    tool('Miroir haut-bas', 'flipV', 'flip-v', () => actions.flip(1)),
    tool('Image d’origine (sans correction)', 'reset', 'reset', () => actions.resetProjection()),
    keystoneOut);
  const projectorRow = el('div', { className: 'robot-projector-row' });
  projectorRow.append(adjust, projector);
  right.append(shutter, slider, projectorRow);

  // Head dial: the body from above (front up), the sight cone turned by the head's yaw.
  const head = el('div', { className: 'robot-head', hidden: true });
  head.dataset.robotHead = '';
  const ns = 'http://www.w3.org/2000/svg';
  const svg = (tag: string, attributes: Record<string, string | number>) => {
    const node = document.createElementNS(ns, tag);
    for (const [name, text] of Object.entries(attributes)) node.setAttribute(name, String(text));
    return node;
  };
  const c = DIAL.size / 2;
  const dial = svg('svg', { viewBox: `0 0 ${DIAL.size} ${DIAL.size}`, class: 'head-dial', 'aria-hidden': 'true' });
  const travel = svg('path', { class: 'head-travel' });
  const cone = svg('path', { class: 'head-cone' });
  const sight = svg('g', {});
  sight.append(cone, svg('circle', { cx: c, cy: c, r: 5, class: 'head-eye' }));
  dial.append(
    svg('circle', { cx: c, cy: c, r: c - 1, class: 'head-face' }), travel,
    svg('rect', { x: c - 9, y: c - 8, width: 18, height: 26, rx: 3, class: 'head-body' }),
    svg('path', { d: `M${c} ${c - 13}l-4 4h8z`, class: 'head-front' }), sight,
    svg('path', { class: 'head-pitch' }));
  const pitchMark = dial.lastElementChild!;
  const lean = (direction: -1 | 0 | 1, label: string, text: string) => {
    const button = el('button', { type: 'button', className: direction ? 'head-lean' : 'head-readout', title: label, ariaLabel: label }, text);
    button.dataset.robotLean = String(direction);
    button.tabIndex = -1;
    button.addEventListener('pointerdown', event => event.preventDefault());
    button.onclick = () => actions.lean(direction);
    return button;
  };
  const readout = lean(0, 'Redresser la tête', '');
  const leans = el('div', { className: 'head-leans' });
  leans.append(lean(-1, 'Pencher la tête à gauche (C)', 'C'), readout, lean(1, 'Pencher la tête à droite (V)', 'V'));
  head.append(dial, leans);
  head.title = 'Orientation de la tête par rapport au corps (1 / 2 : monter, baisser · 3 / 4 : tourner)';

  // Photo slots: the last photo in front, the kept one behind it (right and lower).
  const slots = el('div', { className: 'photo-slots' });
  const slot = (id: PhotoSlotId, label: string) => {
    const button = el('button', { type: 'button', className: `photo-slot photo-slot-${id}`, title: `${label} : cliquer pour la projeter`, ariaLabel: label, hidden: true });
    button.dataset.photoSlot = id;
    const image = el('img', { alt: label });
    if (id === 'last') image.className = 'robot-thumbnail';
    button.append(image);
    button.onclick = () => actions.select(id);
    return { button, image };
  };
  const memorySlot = slot('memory', 'Photo gardée en mémoire');
  const lastSlot = slot('last', 'Dernière photo du robot');
  const keep = el('button', { type: 'button', className: 'photo-keep has-icon', title: 'Garder la dernière photo dans la mémoire photo (disquette rouge)', hidden: true }, `${icon('floppy')}<span>Garder</span>`);
  keep.dataset.photoMemorize = '';
  keep.onclick = () => actions.memorize();
  // Small tools under the slots: undo, next floppy (only those that apply are shown).
  const tools = el('div', { className: 'photo-tools' });
  const photoTool = (data: string, text: string, title: string, run: () => void) => {
    const button = el('button', { type: 'button', title, hidden: true }, text);
    button.dataset.photoTool = data;
    button.onclick = run;
    tools.append(button);
    return button;
  };
  const undoLast = photoTool('undo-last', '↶ Photo', 'Revenir à la photo précédente', () => actions.undo('last'));
  const undoDisk = photoTool('undo-memory', '↶ Disquette', 'Remettre sur la disquette la photo d’avant', () => actions.undo('memory'));
  const nextDisk = photoTool('next-disk', 'Disquette ▸', 'Passer à la disquette photo suivante', () => actions.nextDisk());
  slots.append(memorySlot.button, lastSlot.button, keep, tools);
  host.append(right, head, slots);

  let state: RobotViewState | undefined;
  const zoomBy = (step: number) => {
    if (state && state.zoomable === 'ready') actions.zoom(Math.min(LENS.max, Math.max(LENS.min, state.zoom + step)));
  };
  shutter.onclick = () => actions.shoot();
  projector.onclick = () => actions.toggleProjector();
  // The slider: drag along it (or the wheel, or the arrow keys) to zoom; the top zooms in.
  const fromPointer = (event: PointerEvent) => {
    if (state?.zoomable !== 'ready') return;
    const box = rail.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (box.bottom - event.clientY) / box.height));
    actions.zoom(Math.round(LENS.max - fraction * (LENS.max - LENS.min)));
  };
  slider.addEventListener('pointerdown', event => {
    event.preventDefault();
    event.stopPropagation();
    slider.setPointerCapture(event.pointerId);
    fromPointer(event);
  });
  slider.addEventListener('pointermove', event => { if (slider.hasPointerCapture(event.pointerId)) fromPointer(event); });
  slider.addEventListener('wheel', event => {
    event.preventDefault();
    event.stopPropagation();
    zoomBy(Math.sign(event.deltaY) * 3);
  }, { passive: false });
  slider.addEventListener('keydown', event => {
    const step = event.key === 'ArrowUp' || event.key === 'ArrowRight' ? -3 : event.key === 'ArrowDown' || event.key === 'ArrowLeft' ? 3 : 0;
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    zoomBy(step);
  });

  const present = (node: HTMLElement, presence: ControlPresence) => {
    node.hidden = presence === 'hidden';
    node.dataset.presence = presence;
  };
  let drawn: unknown[] | undefined;
  return {
    update(next: RobotViewState) {
      state = next;
      // Nothing to write while nothing changed. Asked at every pass of the session, drawn or not:
      // the fields are compared one by one (a JSON text of them was built 20 times a second).
      const fields = [
        next.firstPerson, next.frame.x, next.frame.y, next.frame.width, next.frame.height, next.zoom, next.projecting, next.last, next.memory,
        next.selected, next.canMemorize, next.disk?.label, next.disk?.index, next.disk?.count, next.disk?.protected, next.undo.last, next.undo.memory,
        next.keystone[0], next.keystone[1], next.flip[0], next.flip[1], next.camera, next.zoomable, next.projector,
        next.aim[0], next.aim[1], next.aim[2], next.limits.yaw, next.limits.pitch, next.limits.down,
      ];
      if (drawn && fields.every((field, index) => field === drawn![index])) return;
      drawn = fields;
      right.hidden = head.hidden = !next.firstPerson;
      if (next.firstPerson) {
        const { frame } = next;
        right.style.left = `${frame.x + frame.width + 16}px`;
        right.style.top = `${frame.y + frame.height / 2}px`;
        present(shutter, next.camera);
        present(slider, next.zoomable);
        present(projector, next.projector);
        shutter.disabled = next.camera !== 'ready';
        right.hidden = next.camera === 'hidden' && next.zoomable === 'hidden' && next.projector === 'hidden';
        const fraction = zoomFraction(next.zoom);
        fill.style.height = knob.style.bottom = `${(fraction * 100).toFixed(1)}%`;
        const times = magnification(next.zoom).toFixed(1).replace('.', ',');
        value.textContent = `×${times}`;
        slider.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));
        slider.setAttribute('aria-valuetext', `${times} ×`);
        slider.setAttribute('aria-disabled', String(next.zoomable !== 'ready'));
        // Head dial: the cone turns with the head (a positive yaw turns it to the left).
        const [yaw, pitch, roll] = next.aim;
        sight.setAttribute('transform', `rotate(${(-yaw * 180 / Math.PI).toFixed(1)} ${c} ${c})`);
        const half = 0.42;
        const point = (angle: number, radius: number) => `${(c + Math.sin(angle) * radius).toFixed(1)} ${(c - Math.cos(angle) * radius).toFixed(1)}`;
        cone.setAttribute('d', `M${c} ${c}L${point(-half, DIAL.cone)}A${DIAL.cone} ${DIAL.cone} 0 0 1 ${point(half, DIAL.cone)}Z`);
        const reach = next.limits.yaw + half;
        const r = c - 4;
        travel.setAttribute('d', next.limits.yaw > 0.01 ? `M${point(-reach, r)}A${r} ${r} 0 ${reach > Math.PI / 2 ? 1 : 0} 1 ${point(reach, r)}` : '');
        // Up or down: a short mark on the right edge of the dial, higher when the head looks up.
        const lift = Math.max(-1, Math.min(1, pitch / (pitch >= 0 ? next.limits.pitch || 1 : next.limits.down ?? (next.limits.pitch || 1))));
        const y = c - lift * (c - 10);
        pitchMark.setAttribute('d', `M${DIAL.size - 9} ${y.toFixed(1)}h7`);
        const side = (angle: number, left: string, rightSide: string) => (Math.abs(deg(angle)) < 1 ? '' : `${Math.abs(deg(angle))}° ${angle > 0 ? left : rightSide}`);
        const turned = side(yaw, 'à gauche', 'à droite');
        const raised = Math.abs(deg(pitch)) < 1 ? '' : `${pitch > 0 ? '↑' : '↓'} ${Math.abs(deg(pitch))}°`;
        const leaned = Math.abs(deg(roll)) < 1 ? '' : `penchée ${Math.abs(deg(roll))}°`;
        readout.textContent = [turned, raised, leaned].filter(Boolean).join(' · ') || 'Tête droite';
        head.dataset.headAim = `${deg(yaw)},${deg(pitch)},${deg(roll)}`;
      }
      projector.setAttribute('aria-pressed', String(next.projecting));
      adjust.hidden = !next.projecting;
      if (next.projecting) {
        const [h, v] = next.keystone;
        keystoneOut.textContent = `↔ ${Math.round(h * 100)} % · ↕ ${Math.round(v * 100)} %${next.flip[0] ? ' · ⇋' : ''}${next.flip[1] ? ' · ⇵' : ''}`;
        for (const [data, on] of [['flip-h', next.flip[0]], ['flip-v', next.flip[1]]] as const) adjust.querySelector(`[data-projection-adjust="${data}"]`)!.setAttribute('aria-pressed', String(on));
      }
      projector.disabled = next.projector !== 'ready' || (!next.last && !next.memory);
      for (const [entry, url, id] of [[lastSlot, next.last, 'last'], [memorySlot, next.memory, 'memory']] as const) {
        entry.button.hidden = !url;
        if (url && entry.image.src !== url) entry.image.src = url;
        entry.button.setAttribute('aria-pressed', String(next.selected === id));
      }
      // Recording needs a photo and a carried floppy; a protected one shows why it refuses.
      keep.hidden = !(next.disk && next.last);
      keep.disabled = !next.canMemorize;
      const diskName = next.disk ? `« ${next.disk.label} »${next.disk.count > 1 ? ` (${next.disk.index + 1}/${next.disk.count})` : ''}` : '';
      keep.title = next.disk?.protected ? `Disquette ${diskName} protégée en écriture` : `Enregistrer la dernière photo sur la disquette ${diskName} (une photo par disquette)`;
      keep.querySelector('span')!.textContent = next.disk?.protected ? 'Protégée' : 'Garder';
      memorySlot.button.title = `Photo de la disquette ${diskName} : cliquer pour la projeter`;
      undoLast.hidden = !next.undo.last;
      undoDisk.hidden = !next.undo.memory;
      nextDisk.hidden = !next.disk || next.disk.count < 2;
    },
    dispose() {
      right.remove();
      head.remove();
      slots.remove();
    },
  };
}
