import type { ControlPresence } from './robot-view-hud';
import { iconSvg } from './icons-play';

/**
 * The controls of a phone (TACTILE-2, docs/142): a stick under the left thumb, the jump and the
 * boost under the right one, the lamp above them, the robot view under R-01's modes. Each exists
 * only when R-01 has the capability in this level; what acts on a thing is on the thing itself
 * (`action-spots-hud.ts`). In the robot view the shutter takes the place of the jump. Loaded on a
 * touch screen only, after the first frame.
 */
const GLYPHS = {
  jump: '<path d="M12 15V4M7 9l5-5 5 5"/><path d="M5 20h14"/>',
  boost: '<path d="M13 3L5 13h6l-1 8 8-11h-6z"/>',
  lamp: '<path d="M4 10h7l5-4v12l-5-4H4z"/><path d="M19 9l2-1M19.5 12H22M19 15l2 1"/>',
  view: '<rect x="3" y="7" width="18" height="11" rx="3"/><circle cx="8.5" cy="12.5" r="2"/><circle cx="15.5" cy="12.5" r="2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  turn: '<rect x="3" y="8" width="18" height="10" rx="2"/><path d="M8 4a6 6 0 0 1 8 0M16 4V1.5M16 4h-2.5"/>',
} as const;

/** The stick: travel of its knob (CSS pixels), share of it that does nothing. */
const STICK = { travel: 44, dead: 0.18 } as const;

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
  view(): void;
  /** Two fingers on the view: how much farther apart they are than the last time (ratio). */
  pinch(ratio: number): void;
}

export interface TouchState {
  readonly firstPerson: boolean;
  /** A panel, a terminal or a cinematic has the screen: the controls step aside. */
  readonly away: boolean;
  readonly jump: ControlPresence;
  readonly boost: ControlPresence;
  readonly lamp: ControlPresence;
  readonly lampOn: boolean;
}

const uprightKey = 'agi-r-upright';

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
  /** A button held by one finger; let go wherever the finger ends, and when the page loses the hand. */
  function hold(element: HTMLElement, run: (held: boolean) => void) {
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
    releases.push(release);
  }

  const jump = button('jump', 'Sauter (maintenu : plus haut)', 'Saut');
  const boost = button('boost', 'Boost moteur (maintenu)', 'Boost');
  const lamp = button('lamp', 'Lampe (maintenu : faisceau boost)', 'Lampe');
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
  const releaseAll = () => releases.forEach(release => release());
  window.addEventListener('blur', releaseAll, { signal });
  document.addEventListener('visibilitychange', releaseAll, { signal });
  layer.append(stick, lamp, boost, jump);
  host.append(layer);

  // Under the modes and the arms: into the robot's eyes, and back.
  const viewGroup = Object.assign(document.createElement('div'), { className: 'robot-modes touch-view-group' });
  const view = button('view', 'Vue du robot');
  view.classList.replace('touch-button', 'robot-mode');
  view.addEventListener('pointerdown', event => event.preventDefault());
  view.addEventListener('click', actions.view);
  viewGroup.append(view);
  modes.append(viewGroup);

  // The page's bar (notebook, restart, help, settings) opens from a button beside the gear.
  const shell = host.closest<HTMLElement>('.game-shell');
  const bar = shell?.querySelector<HTMLElement>('.game-bar');
  const menu = button('menu', 'Menu de la partie');
  menu.classList.replace('touch-button', 'player-gear');
  const openMenu = (open: boolean) => {
    shell!.toggleAttribute('data-touch-menu', open);
    menu.setAttribute('aria-expanded', String(open));
  };
  if (shell && bar) {
    openMenu(false);
    menu.addEventListener('click', () => openMenu(!shell.hasAttribute('data-touch-menu')));
    bar.addEventListener('click', event => { if ((event.target as HTMLElement).closest('button')) openMenu(false); }, { signal });
    canvas.addEventListener('pointerdown', () => openMenu(false), { signal });
    host.querySelector('.player-corner')?.append(menu);
  }

  // Lying down is the better way to play; standing up stays playable (docs/142). A page cannot
  // turn an iPhone, so it asks; where the browser can lock the screen, one tap does it all.
  const invite = Object.assign(document.createElement('div'), { className: 'touch-invite' });
  invite.dataset.touchInvite = '';
  invite.innerHTML = `${iconSvg(GLYPHS.turn)}<strong>Tourne ton téléphone</strong><span>Le jeu est plus grand couché.</span>`;
  const answer = (text: string, name: string, run: () => void) => {
    const element = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
    element.dataset[name] = '';
    element.addEventListener('click', () => {
      run();
      invite.remove();
      try { sessionStorage.setItem(uprightKey, 'on'); } catch { /* asked again next time */ }
    });
    invite.append(element);
  };
  const orientation = screen.orientation as ScreenOrientation & { lock?(way: 'landscape'): Promise<void> };
  if (typeof orientation?.lock === 'function' && document.fullscreenEnabled) {
    answer('Plein écran couché', 'touchFullscreen', () => {
      void document.documentElement.requestFullscreen().then(() => orientation.lock!('landscape')).catch(() => undefined);
    });
  }
  answer('Continuer debout', 'touchUpright', () => undefined);
  let asked = false;
  try { asked = sessionStorage.getItem(uprightKey) === 'on'; } catch { /* storage refused: ask */ }
  if (!asked) host.append(invite);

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
      if (state.away) releaseAll();
      const present = (element: HTMLElement, presence: ControlPresence, release?: () => void) => {
        element.hidden = presence === 'hidden';
        element.dataset.presence = presence;
        if (element.hidden) release?.();
      };
      present(jump, state.firstPerson ? 'hidden' : state.jump);
      present(boost, state.boost);
      present(lamp, state.lamp);
      lamp.setAttribute('aria-pressed', String(state.lampOn));
      view.dataset.state = state.firstPerson ? 'active' : 'available';
      view.setAttribute('aria-pressed', String(state.firstPerson));
    },
    dispose() {
      releaseAll();
      lifecycle.abort();
      layer.remove();
      viewGroup.remove();
      menu.remove();
      invite.remove();
      shell?.removeAttribute('data-touch-menu');
    },
  };
}
export type TouchControls = ReturnType<typeof mountTouchControls>;
