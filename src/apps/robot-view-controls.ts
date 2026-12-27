import { keyCap } from '../core/keyboard';
import { icon } from './icons';
import { LENS, type ControlPresence, type RobotViewActions, type RobotViewState } from './robot-view-hud';

/** Zoom of the lens as the slider shows it (×1: the default lens of 52°). */
const magnification = (fov: number) => 52 / fov;
const zoomFraction = (fov: number) => (LENS.max - fov) / (LENS.max - LENS.min);

/** Size of the head dial (CSS pixels of its view box) and radius of its sight cone. */
const DIAL = { size: 64, cone: 26 } as const;
const deg = (radians: number) => Math.round(radians * 180 / Math.PI);

/**
 * Robot view controls (docs/26, docs/69): on the right of the photo frame, a column with the
 * shutter, the vertical zoom slider and the projector switch, each shown only when the level gives
 * its capability (`controlPresence`); at the top centre, the head dial: the body seen from above,
 * the head's sight cone turned as the head is (Rz written large), its travel in the mode, with the
 * lean keys beside. Loaded at the first robot view (the game's initial weight has a ceiling).
 */
export function mountRobotViewControls(host: HTMLElement, actions: RobotViewActions) {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, html = '') => {
    const node = Object.assign(document.createElement(tag), props);
    if (html) node.innerHTML = html;
    return node;
  };
  const right = el('div', { className: 'robot-view-controls robot-view-right', hidden: true });
  const shutter = el('button', { type: 'button', className: 'robot-shutter has-icon', title: `Prendre la photo (${keyCap('E')})`, ariaLabel: 'Prendre la photo' }, icon('camera'));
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
  const projector = el('button', { type: 'button', className: 'robot-projector has-icon', title: `Projecteur (${keyCap('P')}) : projette la photo choisie en haut à droite`, ariaLabel: 'Projecteur' }, icon('projector'));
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
  const c = DIAL.size / 2;
  head.innerHTML = `<svg viewBox="0 0 ${DIAL.size} ${DIAL.size}" class="head-dial" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${c - 1}" class="head-face"/><path class="head-travel"/>`
    + `<rect x="${c - 9}" y="${c - 8}" width="18" height="26" rx="3" class="head-body"/><path d="M${c} ${c - 13}l-4 4h8z" class="head-front"/>`
    + `<g><path class="head-cone"/><circle cx="${c}" cy="${c}" r="5" class="head-eye"/></g><path class="head-pitch"/></svg>`;
  const [travel, cone, pitchMark] = head.querySelectorAll('.head-travel, .head-cone, .head-pitch');
  const sight = cone!.parentElement!;
  const lean = (direction: -1 | 0 | 1, label: string, text: string) => {
    const button = el('button', { type: 'button', className: direction ? 'head-lean' : 'head-readout', title: label, ariaLabel: label }, text);
    button.dataset.robotLean = String(direction);
    button.tabIndex = -1;
    button.addEventListener('pointerdown', event => event.preventDefault());
    button.onclick = () => actions.lean(direction);
    return button;
  };
  const readout = lean(0, 'Redresser la tête (Rz : rotation de la tête sur le châssis)', '');
  const rz = el('b', { className: 'head-rz' });
  const rest = el('span', { className: 'head-rest' });
  readout.append(rz, rest);
  const leans = el('div', { className: 'head-leans' });
  leans.append(lean(-1, 'Pencher la tête à gauche', '↶'), readout, lean(1, 'Pencher la tête à droite', '↷'));
  head.append(leans);
  host.append(right, head);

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
      // Nothing to write while nothing changed (asked at every pass of the session).
      const fields = [
        next.firstPerson, next.frame.x, next.frame.y, next.frame.width, next.frame.height, next.zoom, next.projecting, next.last, next.memory,
        next.keystone[0], next.keystone[1], next.flip[0], next.flip[1], next.camera, next.zoomable, next.projector,
        next.aim[0], next.aim[1], next.aim[2], next.limits.yaw, next.limits.pitch, next.limits.roll, next.limits.down,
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
        cone!.setAttribute('d', `M${c} ${c}L${point(-half, DIAL.cone)}A${DIAL.cone} ${DIAL.cone} 0 0 1 ${point(half, DIAL.cone)}Z`);
        const reach = next.limits.yaw + half;
        const r = c - 4;
        travel!.setAttribute('d', next.limits.yaw > 0.01 ? `M${point(-reach, r)}A${r} ${r} 0 ${reach > Math.PI / 2 ? 1 : 0} 1 ${point(reach, r)}` : '');
        // Up or down: a short mark on the right edge of the dial, higher when the head looks up.
        const lift = Math.max(-1, Math.min(1, pitch / (pitch >= 0 ? next.limits.pitch || 1 : next.limits.down ?? (next.limits.pitch || 1))));
        const y = c - lift * (c - 10);
        pitchMark!.setAttribute('d', `M${DIAL.size - 9} ${y.toFixed(1)}h7`);
        // Rz first, large: the turn of the head on the chassis (greg); then up/down and lean, small.
        const turn = Math.abs(deg(yaw));
        rz.textContent = `Rz ${turn}°${turn ? (yaw > 0 ? ' à gauche' : ' à droite') : ''}`;
        const raised = Math.abs(deg(pitch)) < 1 ? '' : `${pitch > 0 ? '↑' : '↓'} ${Math.abs(deg(pitch))}°`;
        const leaned = Math.abs(deg(roll)) < 1 ? '' : `penchée ${Math.abs(deg(roll))}°`;
        rest.textContent = [raised, leaned].filter(Boolean).join(' · ');
        head.dataset.turn = turn ? 'turned' : 'straight';
        for (const button of leans.querySelectorAll<HTMLElement>('.head-lean')) button.hidden = next.limits.roll <= 0;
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
    },
    dispose() {
      right.remove();
      head.remove();
    },
  };
}
