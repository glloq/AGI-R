type Point = readonly [number, number, number];

/**
 * The player's laser (docs/165): held, the button (X, the touch button) lets it out of R-01's head
 * and shows where it aims; let go, it fires. A tap fires as soon as it is out. It stays out for a
 * few shots, then goes back behind its hatch. Loaded only where the level gives the laser.
 */

/** Ticks of the world (30 a second): the hatch opening, and how long the laser waits for another shot. */
export const LASER_HATCH = { open: 9, wait: 120 } as const;

export interface LaserControlHooks {
  /** What is at the centre of the player's view, as last drawn. */
  aim(): Point;
  fire(at: Point): void;
}

/** The state of the trigger alone, tick by tick (no DOM: tests). */
export function laserTrigger(fire: () => void) {
  let out = 0;
  let held = false;
  let asked = false;
  let left = 0;
  return {
    /** 0 behind its hatch, 1 out. */
    get open() { return out / LASER_HATCH.open; },
    get held() { return held; },
    press() { held = true; left = LASER_HATCH.wait; },
    /** Let go: fires, now or once out. */
    release() {
      if (!held) return;
      held = false;
      asked = true;
      left = LASER_HATCH.wait;
    },
    /** A panel, a cinematic, the page left: nothing fires, the laser goes back in. */
    cancel() { held = asked = false; left = 0; },
    tick() {
      if (left > 0 && !held) left--;
      out = left > 0 ? Math.min(LASER_HATCH.open, out + 1) : Math.max(0, out - 1);
      if (!asked || out < LASER_HATCH.open) return;
      asked = false;
      fire();
    },
  };
}

export function mountLaserControl(host: HTMLElement, canvas: HTMLElement, hooks: LaserControlHooks) {
  const sight = Object.assign(document.createElement('div'), { className: 'laser-sight', hidden: true });
  sight.dataset.laserSight = '';
  sight.setAttribute('aria-hidden', 'true');
  host.append(sight);
  const trigger = laserTrigger(() => hooks.fire(hooks.aim()));
  let shown = '';
  return {
    press: trigger.press,
    release: trigger.release,
    cancel: trigger.cancel,
    tick: trigger.tick,
    get open() { return trigger.open; },
    /** The sight at the centre of the picture, while the laser is out. Written when it changes only. */
    draw(cooling: boolean) {
      const state = !trigger.open ? '' : cooling ? 'cooling' : trigger.open < 1 ? 'opening' : trigger.held ? 'aiming' : 'ready';
      const key = state && `${state}|${canvas.offsetLeft + canvas.offsetWidth / 2}|${canvas.offsetTop + canvas.offsetHeight / 2}`;
      if (key === shown) return;
      shown = key;
      sight.hidden = !state;
      if (!state) return;
      sight.dataset.laserSight = state;
      sight.style.left = `${canvas.offsetLeft + canvas.offsetWidth / 2}px`;
      sight.style.top = `${canvas.offsetTop + canvas.offsetHeight / 2}px`;
    },
    dispose() { sight.remove(); },
  };
}
export type LaserControl = ReturnType<typeof mountLaserControl>;
