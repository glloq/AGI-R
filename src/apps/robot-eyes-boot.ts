import type { BootReport } from './robot-boot-sequence';

/**
 * Boot of R-01 (lot CX-2, then RB-1 and RB-2, greg 2026-12-13): at the start of every level, seen
 * through R-01's eyes, the player first watches the robot wake up. This small
 * part is on the game's start path: it shows the black eyelids and hides the HUD at once (before
 * the first picture), holds the robot, and loads the sequence itself (`robot-boot-sequence`: its
 * texts, its CSS, its timeline) apart, on demand. The whole boot lasts under 4 s: the game and the
 * level finish loading under it, the player cannot move until it ends.
 * `data-robot-boot` on the picture says `wait` (shown, not started), `on`, then `done`.
 */
export interface EyesBoot {
  /** The robot is held: the simulation does not run. */
  readonly holding: boolean;
  /**
   * When the boot ends (`performance.now()` time), once its sequence plays: the start capsule
   * finishes opening at that instant (greg, 2026-12-20). Undefined before.
   */
  readonly endsAt: number | undefined;
  /** Plays the sequence (the room is ready to play). Called once. */
  start(): void;
  /** Ends it at once (disposal). */
  end(): void;
}

/** Shows the closed eyes over `host` now; `start()` plays the boot. */
export function prepareEyesBoot(host: HTMLElement, canvas: HTMLElement, reduced: () => boolean, report: () => BootReport, ended?: () => void): EyesBoot {
  const layer = document.createElement('div');
  layer.className = 'eyes-boot';
  layer.setAttribute('aria-hidden', 'true');
  layer.append(Object.assign(document.createElement('i'), { className: 'eyes-boot-lid' }), Object.assign(document.createElement('i'), { className: 'eyes-boot-lid' }));
  host.append(layer);
  host.dataset.robotBooting = '';
  canvas.dataset.robotBoot = 'wait';
  const sequence = import('./robot-boot-sequence');
  let holding = true;
  let started = false;
  let stop: (() => void) | undefined;
  let endsAt: number | undefined;
  let fallback: ReturnType<typeof setTimeout> | undefined;
  function end() {
    if (!holding) return;
    holding = false;
    clearTimeout(fallback);
    stop?.();
    layer.remove();
    delete host.dataset.robotBooting;
    for (const element of host.querySelectorAll('[data-boot-shown]')) element.removeAttribute('data-boot-shown');
    canvas.dataset.robotBoot = 'done';
    ended?.();
  }
  return {
    get holding() { return holding; },
    get endsAt() { return endsAt; },
    start() {
      if (started || !holding) return;
      started = true;
      canvas.dataset.robotBoot = 'on';
      // Without its sequence (a chunk that does not load), the eyes simply open.
      fallback = setTimeout(end, 4000);
      endsAt = performance.now() + 4000;
      sequence.then(module => {
        if (!holding) return;
        clearTimeout(fallback);
        endsAt = performance.now() + module.bootLength(reduced());
        stop = module.playBootSequence({ host, layer, reduced: reduced(), report: report(), done: end });
      }, () => undefined);
    },
    end,
  };
}
