import type { ControlPresence } from './robot-view-hud';
import { iconSvg } from './icons-play';

/**
 * The controls of a phone (TACTILE-2, docs/142): a stick under the left thumb, the jump and the
 * boost under the right one, the lamp above them, the robot view and the neck under R-01's modes. Each exists
 * only when R-01 has the capability in this level; what acts on a thing is on the thing itself
 * (`action-spots-hud.ts`). In the robot view the shutter takes the place of the jump, or stands beside it when R-01, folded up, can jump. Loaded on a
 * touch screen only, after the first frame.
 */
const GLYPHS = {
  jump: '<path d="M12 15V4M7 9l5-5 5 5"/><path d="M5 20h14"/>',
  boost: '<path d="M13 3L5 13h6l-1 8 8-11h-6z"/>',
  lamp: '<path d="M4 10h7l5-4v12l-5-4H4z"/><path d="M19 9l2-1M19.5 12H22M19 15l2 1"/>',
  laser: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  up: '<path d="M7 8l5-5 5 5"/><rect x="4" y="12" width="16" height="9" rx="3"/><path d="M9 16.5h.01M15 16.5h.01"/>',
  down: '<rect x="4" y="3" width="16" height="9" rx="3"/><path d="M9 7.5h.01M15 7.5h.01M7 16l5 5 5-5"/>',
  view: '<rect x="3" y="7" width="18" height="11" rx="3"/><circle cx="8.5" cy="12.5" r="2"/><circle cx="15.5" cy="12.5" r="2"/>',
} as const;

/** The stick: travel of its knob (CSS pixels), share of it that does nothing. */
const STICK = { travel: 44, dead: 0.18 } as const;

/** The neck, held: the first notch at once, the next ones after a pause (a tap is one notch), all the way in a second. */
const NECK = { wait: 280, every: 70 } as const;

/** Where the thumb is, as throttle and steering (-1 to 1), from its offset to the stick's centre. */
export function stickDrive(dx: number, dy: number): [throttle: number, steering: number] {
  const length = Math.hypot(dx, dy);
  const reach = Math.min(1, length / STICK.travel);
  if (reach <= STICK.dead) return [0, 0];
  const strength = (reach - STICK.dead) / (1 - STICK.dead);
  const round = (value: number) => Math.round(value * 100) / 100 + 0;
  return [round(-dy / length * strength), round(dx / length * strength)];
}

export interface TouchActions {
  drive(throttle: number, steering: number): void;
  jump(held: boolean): void;
  boost(held: boolean): void;
  /** Pressed and let go, as F: a tap switches the lamp, held it lights the boost beam. */
  lamp(held: boolean): void;
  /** Held, the laser comes out and aims; let go, it fires (docs/165). */
  laser(held: boolean): void;
  view(): void;
  /** One notch of the telescopic neck, as H and B. */
  neck(direction: 1 | -1): void;
  /** Two fingers on the view: how much farther apart they are than the last time (ratio). */
  pinch(ratio: number): void;
}

export interface TouchState {
  readonly firstPerson: boolean;
  /** R-01 jumps from this view (folded up, from the robot view too). */
  readonly jumps: boolean;
  /** A panel, a terminal or a cinematic has the screen: the controls step aside. */
  readonly away: boolean;
  readonly jump: ControlPresence;
  readonly boost: ControlPresence;
  readonly lamp: ControlPresence;
  readonly lampOn: boolean;
  readonly laser: ControlPresence;
  readonly laserOut: boolean;
  /** The neck in this mode: fixed (no buttons), free, or at one end of its travel. */
  readonly neck: 'fixed' | 'free' | 'top' | 'bottom';
}

export function mountTouchControls(host: HTMLElement, canvas: HTMLElement, modes: HTMLElement, actions: TouchActions) {
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const layer = Object.assign(document.createElement('div'), { className: 'touch-controls' });
  layer.dataset.touchControls = '';

  function button(name: keyof typeof GLYPHS, label: string, text = '') {
    const element = Object.assign(document.createElement('button'), { type: 'button', className: `touch-button touch-${name}`, tabIndex: -1, title: label });
    element.dataset.touchButton = name;
    element.setAttribute('aria-label', label);
    element.innerHTML = iconSvg(GLYPHS[name]);
    if (text) element.append(Object.assign(document.createElement('span'), { textContent: text }));
    element.addEventListener('contextmenu', event => event.preventDefault());
    return element;
  }
  const releases: (() => void)[] = [];
  /** The neck's two buttons, apart: they go with the neck, the stick stays in hand (REJEU-1). */
  const neckReleases: (() => void)[] = [];
  /** A button held by one finger; let go wherever the finger ends, and when the page loses the hand. */
  function hold(element: HTMLElement, run: (held: boolean) => void, group = releases) {
    let finger: number | undefined;
    const release = () => {
      if (finger === undefined) return;
      finger = undefined;
      delete element.dataset.held;
      run(false);
    };
    element.addEventListener('pointerdown', event => {
      event.preventDefault();
      if (finger !== undefined) return;
      finger = event.pointerId;
      element.setPointerCapture(event.pointerId);
      element.dataset.held = '';
      run(true);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      element.addEventListener(type, event => { if (event.pointerId === finger) release(); });
    }
    group.push(release);
  }

  const jump = button('jump', 'Sauter (maintenu : plus haut)', 'Saut');
  const boost = button('boost', 'Boost moteur (maintenu)', 'Boost');
  const lamp = button('lamp', 'Lampe (maintenu : faisceau boost)', 'Lampe');
  const laser = button('laser', 'Tir laser (maintenu : viser, lâcher : tirer)', 'Tir');
  hold(laser, actions.laser);
  hold(jump, actions.jump);
  hold(boost, actions.boost);
  hold(lamp, actions.lamp);

  const stick = Object.assign(document.createElement('div'), { className: 'touch-stick' });
  stick.dataset.touchStick = '';
  stick.setAttribute('role', 'application');
  stick.setAttribute('aria-label', 'Conduire R-01');
  const knob = document.createElement('i');
  stick.append(knob);
  let thumb: { id: number; x: number; y: number } | undefined;
  let driven = '0,0';
  const steer = (dx: number, dy: number) => {
    const scale = Math.min(1, STICK.travel / (Math.hypot(dx, dy) || 1));
    knob.style.transform = `translate(${Math.round(dx * scale)}px, ${Math.round(dy * scale)}px)`;
    const drive = stickDrive(dx, dy);
    if (String(drive) === driven) return;
    driven = String(drive);
    actions.drive(...drive);
  };
  const releaseStick = () => {
    thumb = undefined;
    steer(0, 0);
  };
  stick.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (thumb) return;
    const box = stick.getBoundingClientRect();
    thumb = { id: event.pointerId, x: box.x + box.width / 2, y: box.y + box.height / 2 };
    stick.setPointerCapture(event.pointerId);
    steer(event.clientX - thumb.x, event.clientY - thumb.y);
  });
  stick.addEventListener('pointermove', event => { if (event.pointerId === thumb?.id) steer(event.clientX - thumb.x, event.clientY - thumb.y); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    stick.addEventListener(type, event => { if (event.pointerId === thumb?.id) releaseStick(); });
  }
  releases.push(releaseStick);
  const releaseNeck = () => neckReleases.forEach(release => release());
  const releaseAll = () => { releases.forEach(release => release()); releaseNeck(); };
  window.addEventListener('blur', releaseAll, { signal });
  document.addEventListener('visibilitychange', releaseAll, { signal });
  layer.append(stick, lamp, laser, boost, jump);
  host.append(layer);

  // Under the modes and the arms: into the robot's eyes, and back.
  const viewGroup = Object.assign(document.createElement('div'), { className: 'robot-modes touch-view-group' });
  const view = button('view', 'Vue du robot');
  view.classList.replace('touch-button', 'robot-mode');
  view.addEventListener('pointerdown', event => event.preventDefault());
  view.addEventListener('click', actions.view);
  viewGroup.append(view);

  // Beside it, one above the other: the neck up and down (docs/142). Last, so that nothing moves when it goes.
  const neckGroup = Object.assign(document.createElement('div'), { className: 'robot-modes touch-neck', hidden: true });
  const neckButton = (name: 'up' | 'down', label: string, direction: 1 | -1) => {
    const element = button(name, label);
    element.classList.replace('touch-button', 'robot-mode');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const step = (wait: number) => {
      actions.neck(direction);
      timer = setTimeout(step, wait, NECK.every);
    };
    hold(element, held => {
      clearTimeout(timer);
      if (held) step(NECK.wait);
    }, neckReleases);
    neckGroup.append(element);
    return element;
  };
  const up = neckButton('up', 'Monter la tête (maintenu : jusqu’en haut)', 1);
  const down = neckButton('down', 'Baisser la tête (maintenu : jusqu’en bas)', -1);
  modes.append(viewGroup, neckGroup);

  // Two fingers on the view: closer or farther (the lens in the robot view).
  const fingers = new Map<number, readonly [number, number]>();
  let apart = 0;
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  };
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    apart = spread();
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    if (!fingers.has(event.pointerId)) return;
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    const now = spread();
    if (now && apart) actions.pinch(now / apart);
    apart = now;
  }, { signal });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(type, event => { fingers.delete(event.pointerId); apart = spread(); }, { signal });
  }

  let shown = '';
  return {
    /** Two fingers on the view: the camera does not turn meanwhile. */
    get pinching() { return fingers.size > 1; },
    update(state: TouchState) {
      const key = Object.values(state).join('|');
      if (key === shown) return;
      shown = key;
      layer.hidden = state.away;
      neckGroup.hidden = state.neck === 'fixed';
      if (state.away) releaseAll();
      else if (neckGroup.hidden) releaseNeck();
      up.setAttribute('aria-disabled', String(state.neck === 'top'));
      down.setAttribute('aria-disabled', String(state.neck === 'bottom'));
      const present = (element: HTMLElement, presence: ControlPresence, release?: () => void) => {
        element.hidden = presence === 'hidden';
        element.dataset.presence = presence;
        if (element.hidden) release?.();
      };
      present(jump, state.jumps ? state.jump : 'hidden');
      present(boost, state.boost);
      present(lamp, state.lamp);
      present(laser, state.laser);
      laser.setAttribute('aria-pressed', String(state.laserOut));
      lamp.setAttribute('aria-pressed', String(state.lampOn));
      view.dataset.state = state.firstPerson ? 'active' : 'available';
      view.setAttribute('aria-pressed', String(state.firstPerson));
    },
    dispose() {
      releaseAll();
      lifecycle.abort();
      layer.remove();
      viewGroup.remove();
      neckGroup.remove();
    },
  };
}
export type TouchControls = ReturnType<typeof mountTouchControls>;
