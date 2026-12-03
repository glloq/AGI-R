import { icon } from './icons';

/** Narrowest and widest lens of the robot camera (vertical field of view, degrees). */
export const LENS = { min: 12, max: 65 } as const;

export type PhotoSlotId = 'last' | 'memory';

export interface RobotViewState {
  readonly firstPerson: boolean;
  /** The photo frame on screen (CSS pixels of the view). */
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
  /** Automatic or fixed exposure of the next photos. */
  readonly exposure: 'auto' | 'fixed';
  readonly roll: number;
  /** Corrections of the projected picture (keystone across and up, mirrors). */
  readonly keystone: readonly [number, number];
  readonly flip: readonly [boolean, boolean];
  /** Capabilities of the level (docs/30): a control whose capability is unavailable is disabled. */
  readonly camera?: boolean;
  readonly zoomable?: boolean;
  readonly projector?: boolean;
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
  toggleExposure(): void;
  /** Keystone step (axis 0: across, 1: up; ±1), mirror (axis), or back to the plain picture. */
  keystone(axis: 0 | 1, direction: -1 | 1): void;
  flip(axis: 0 | 1): void;
  resetProjection(): void;
}

const ARC = { start: 225, sweep: 270 } as const;
const RING = { size: 92, radius: 40 } as const;

/** A point of the zoom ring at `fraction` of its arc (0: widest lens, at the lower left). */
function ringPoint(fraction: number) {
  const angle = (ARC.start - ARC.sweep * fraction) * Math.PI / 180;
  const c = RING.size / 2;
  return [c + Math.cos(angle) * RING.radius, c - Math.sin(angle) * RING.radius] as const;
}
const zoomFraction = (fov: number) => (LENS.max - fov) / (LENS.max - LENS.min);

/**
 * Robot view controls (docs/26): a shutter with a zoom ring around it and the projector switch on
 * the right of the photo frame; lean the head left, right or straight on its left. The two photo
 * slots stay at the top right in both views: the last photo, and behind it, a little to the right
 * and lower, the photo kept in the red photo memory. A click on one projects it.
 */
export function mountRobotViewHud(host: HTMLElement, actions: RobotViewActions) {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, html = '') => {
    const node = Object.assign(document.createElement(tag), props);
    if (html) node.innerHTML = html;
    return node;
  };
  const right = el('div', { className: 'robot-view-controls robot-view-right', hidden: true });
  const left = el('div', { className: 'robot-view-controls robot-view-left', hidden: true });
  const ns = 'http://www.w3.org/2000/svg';
  const ring = document.createElementNS(ns, 'svg');
  ring.setAttribute('viewBox', `0 0 ${RING.size} ${RING.size}`);
  ring.setAttribute('class', 'zoom-ring');
  ring.setAttribute('role', 'slider');
  ring.setAttribute('tabindex', '0');
  ring.setAttribute('aria-label', 'Zoom de la caméra');
  ring.setAttribute('aria-valuemin', '0');
  ring.setAttribute('aria-valuemax', '100');
  ring.dataset.robotZoom = '';
  const track = document.createElementNS(ns, 'path');
  track.setAttribute('class', 'zoom-track');
  const fill = document.createElementNS(ns, 'path');
  fill.setAttribute('class', 'zoom-fill');
  const knob = document.createElementNS(ns, 'circle');
  knob.setAttribute('r', '6');
  knob.setAttribute('class', 'zoom-knob');
  ring.append(track, fill, knob);
  const arc = (to: number) => {
    const [x0, y0] = ringPoint(0);
    const [x1, y1] = ringPoint(to);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${RING.radius} ${RING.radius} 0 ${ARC.sweep * to > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  track.setAttribute('d', arc(1));
  const shutter = el('button', { type: 'button', className: 'robot-shutter has-icon', title: 'Prendre la photo (E)', ariaLabel: 'Prendre la photo' }, icon('camera'));
  shutter.dataset.robotShutter = '';
  const dial = el('div', { className: 'robot-dial' });
  dial.append(ring, shutter);
  const projector = el('button', { type: 'button', className: 'robot-projector has-icon', title: 'Projecteur (P) : projette la photo choisie en haut à droite', ariaLabel: 'Projecteur' }, `${icon('projector')}<span>Projecteur</span>`);
  projector.dataset.robotProjector = '';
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
  right.append(dial, projector, adjust);
  const lean = (direction: -1 | 0 | 1, label: string, key: string, name: Parameters<typeof icon>[0]) => {
    const button = el('button', { type: 'button', className: 'icon-button has-icon', title: `${label}${key ? ` (${key})` : ''}`, ariaLabel: label }, icon(name));
    button.dataset.robotLean = String(direction);
    button.onclick = () => actions.lean(direction);
    return button;
  };
  const rollOut = el('output', { className: 'robot-roll' });
  left.append(lean(-1, 'Pencher la tête à gauche', 'C', 'leanLeft'), lean(0, 'Redresser la tête', '', 'level'), lean(1, 'Pencher la tête à droite', 'V', 'leanRight'), rollOut);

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
  // Small tools under the slots: undo, next floppy, exposure (only those that apply are shown).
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
  const exposure = photoTool('exposure', 'Expo auto', 'Exposition des prochaines photos : automatique ou fixe (photos de projections successives)', () => actions.toggleExposure());
  exposure.hidden = false;
  slots.append(memorySlot.button, lastSlot.button, keep, tools);
  host.append(right, left, slots);

  let state: RobotViewState | undefined;
  shutter.onclick = () => actions.shoot();
  projector.onclick = () => actions.toggleProjector();
  // The ring: drag around it (or the wheel, or the arrow keys) to zoom.
  const fromPointer = (event: PointerEvent) => {
    const box = ring.getBoundingClientRect();
    const x = event.clientX - (box.left + box.width / 2);
    const y = (box.top + box.height / 2) - event.clientY;
    let angle = Math.atan2(y, x) * 180 / Math.PI;
    // Angles of the arc run from 225° down to −45° (clockwise).
    if (angle < -90) angle += 360;
    const fraction = Math.min(1, Math.max(0, (ARC.start - angle) / ARC.sweep));
    actions.zoom(Math.round(LENS.max - fraction * (LENS.max - LENS.min)));
  };
  ring.addEventListener('pointerdown', event => {
    event.preventDefault();
    event.stopPropagation();
    ring.setPointerCapture(event.pointerId);
    fromPointer(event);
  });
  ring.addEventListener('pointermove', event => { if (ring.hasPointerCapture(event.pointerId)) fromPointer(event); });
  ring.addEventListener('wheel', event => {
    event.preventDefault();
    if (state) actions.zoom(Math.min(LENS.max, Math.max(LENS.min, state.zoom + Math.sign(event.deltaY) * 3)));
  }, { passive: false });
  ring.addEventListener('keydown', event => {
    if (!state) return;
    const step = event.key === 'ArrowUp' || event.key === 'ArrowRight' ? -3 : event.key === 'ArrowDown' || event.key === 'ArrowLeft' ? 3 : 0;
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    actions.zoom(Math.min(LENS.max, Math.max(LENS.min, state.zoom + step)));
  });

  let shown = '';
  let drawn: unknown[] | undefined;
  return {
    update(next: RobotViewState) {
      state = next;
      // Nothing to write while nothing changed. Asked at every pass of the session, drawn or not:
      // the fields are compared one by one (a JSON text of them was built 20 times a second).
      const fields = [
        next.firstPerson, next.frame.x, next.frame.y, next.frame.width, next.frame.height, next.zoom, next.projecting, next.last, next.memory,
        next.selected, next.canMemorize, next.disk?.label, next.disk?.index, next.disk?.count, next.disk?.protected, next.undo.last, next.undo.memory,
        next.exposure, next.roll, next.keystone[0], next.keystone[1], next.flip[0], next.flip[1], next.camera, next.zoomable, next.projector,
      ];
      if (drawn && fields.every((value, index) => value === drawn![index])) return;
      drawn = fields;
      const { frame } = next;
      right.hidden = left.hidden = !next.firstPerson;
      if (next.firstPerson) {
        const key = `${frame.x}|${frame.y}|${frame.width}|${frame.height}`;
        if (key !== shown) {
          shown = key;
          right.style.left = `${frame.x + frame.width + 12}px`;
          right.style.top = `${frame.y + frame.height / 2}px`;
          left.style.left = `${Math.max(4, frame.x - 52)}px`;
          left.style.top = `${frame.y + frame.height / 2}px`;
        }
        const fraction = zoomFraction(next.zoom);
        fill.setAttribute('d', fraction > 0.005 ? arc(fraction) : '');
        const [kx, ky] = ringPoint(fraction);
        knob.setAttribute('cx', kx.toFixed(1));
        knob.setAttribute('cy', ky.toFixed(1));
        ring.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));
        ring.setAttribute('aria-valuetext', `${(52 / next.zoom).toFixed(1)} ×`);
        rollOut.textContent = `${Math.round(next.roll * 180 / Math.PI)}°`;
      }
      projector.setAttribute('aria-pressed', String(next.projecting));
      adjust.hidden = !next.projecting;
      if (next.projecting) {
        const [h, v] = next.keystone;
        keystoneOut.textContent = `↔ ${Math.round(h * 100)} % · ↕ ${Math.round(v * 100)} %${next.flip[0] ? ' · ⇋' : ''}${next.flip[1] ? ' · ⇵' : ''}`;
        for (const [data, on] of [['flip-h', next.flip[0]], ['flip-v', next.flip[1]]] as const) adjust.querySelector(`[data-projection-adjust="${data}"]`)!.setAttribute('aria-pressed', String(on));
      }
      projector.disabled = next.projector === false || (!next.last && !next.memory);
      shutter.disabled = next.camera === false;
      ring.setAttribute('aria-disabled', String(next.zoomable === false));
      ring.classList.toggle('is-disabled', next.zoomable === false);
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
      exposure.textContent = next.exposure === 'auto' ? 'Expo auto' : 'Expo fixe';
      exposure.setAttribute('aria-pressed', String(next.exposure === 'fixed'));
    },
    dispose() {
      right.remove();
      left.remove();
      slots.remove();
    },
  };
}
