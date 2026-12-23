/**
 * Adaptive render resolution (docs/engine/13-contrat-ordonnanceur.md, docs/32 M3). Pure: fed with
 * the interval between two consecutive drawn frames, it answers the share of the profile's
 * resolution to draw at. It never touches the simulation, the frame rate target, the lights or
 * anything a puzzle reads: only the number of pixels of the 3D view (the interface stays native).
 *
 * The rate is capped at its target, so a rate that holds says nothing about the room left. The
 * governor therefore lowers on evidence (the rate stayed under the target for `lowerAfter`) and
 * raises on trial: after `raiseAfter` at the target it tries one step up; a trial that fails goes
 * back down and doubles the wait before the next one (up to `raiseMax`). A machine that cannot
 * hold a step is thus asked less and less often, and the picture does not pump. A step that held
 * its trial but is lost soon after (R-01 looks away from the heavy side of a hall, then back at it)
 * counts as a failed one too.
 */
export interface GovernorOptions {
  /** Lowest share of the profile's resolution (per axis). */
  readonly min: number;
  /** Change per decision (per axis). */
  readonly step: number;
  /** The rate is « under » below this share of the target. */
  readonly tolerance: number;
  /** Milliseconds under the target before lowering. */
  readonly lowerAfter: number;
  /** Milliseconds at the target before the first trial up; doubled after each failed trial. */
  readonly raiseAfter: number;
  readonly raiseMax: number;
  /** Milliseconds ignored after a change: the first frames at a new size pay its buffers. */
  readonly settle: number;
}

export const GOVERNOR_DEFAULTS: GovernorOptions = {
  min: 0.5, step: 0.125, tolerance: 0.9, lowerAfter: 1500, raiseAfter: 8000, raiseMax: 120_000, settle: 750,
};

/**
 * Lowest factor for a profile that draws `scale` of the screen pixels (per axis): the view never
 * goes under `min` of the screen itself. « Économique » (0.65) may thus give 23 % away, not half
 * of what it has left: on by default (ADR 0135), the option must not blur a clue on the slowest
 * machines.
 */
export const floorFor = (scale: number, min = GOVERNOR_DEFAULTS.min) => Math.min(1, min / scale);

/** Milliseconds between two frames beyond which the view was stopped, not slow. */
const PAUSE = 1500;

/** A step up lost within this time of play (ms) was not one the level can hold. */
const PROVEN = 30_000;

export class ResolutionGovernor {
  private current = 1;
  private under = 0;
  private held = 0;
  private settling = 0;
  private wait: number;
  /** A trial up is being judged: failing it sends the factor back down and doubles the wait. */
  private trial = false;
  /** Milliseconds drawn since the last step up; undefined once it is proven, or lost. */
  private raised: number | undefined;
  private readonly options: GovernorOptions;
  /** Changes since the start (diagnostic). */
  changes = 0;
  /**
   * Lowest factor allowed now: `options.min` unless the session raises it for a profile that
   * already draws fewer pixels (`floorFor`).
   */
  min: number;

  constructor(options: Partial<GovernorOptions> = {}) {
    this.options = { ...GOVERNOR_DEFAULTS, ...options };
    this.wait = this.options.raiseAfter;
    this.min = this.options.min;
  }

  /** Share of the profile's resolution to draw at, between `min` and 1. */
  get factor() {
    return this.current;
  }

  /** Nothing left to give: the factor is at its lowest. */
  get floor() {
    return this.current <= this.min;
  }

  /** Back to the full resolution (new room, new profile, option switched off). */
  reset() {
    this.current = 1;
    this.under = this.held = this.settling = 0;
    this.wait = this.options.raiseAfter;
    this.trial = false;
    this.raised = undefined;
  }

  /** The view was idle or paused: what was being timed no longer describes a steady rate. */
  interrupt() {
    this.under = 0;
    this.held = 0;
  }

  /**
   * One drawn frame, `interval` milliseconds after the previous drawn one, for a target of
   * `rate` images per second. Returns the factor to use from the next frame on.
   */
  sample(interval: number, rate: number): number {
    const { step, tolerance, lowerAfter, raiseMax } = this.options;
    const min = this.min;
    const period = 1000 / rate;
    // A pause (tab hidden, room load) is not a rate: start over. A frame of half a second is one.
    if (!(interval > 0) || interval > PAUSE) {
      this.interrupt();
      return this.current;
    }
    if (this.raised !== undefined) {
      this.raised += interval;
      if (this.raised >= PROVEN) {
        // The step is held for good: the next trial waits the base delay again.
        this.raised = undefined;
        this.wait = this.options.raiseAfter;
      }
    }
    if (this.settling > 0) {
      this.settling -= interval;
      return this.current;
    }
    if (interval > period / tolerance) {
      this.under += interval;
      this.held = 0;
      // A trial that fails is undone at once: the step below was holding.
      if (this.under >= (this.trial ? lowerAfter / 2 : lowerAfter) && this.current > min) {
        if (this.raised !== undefined) this.wait = Math.min(raiseMax, this.wait * 2);
        this.change(Math.max(min, this.current - step));
      }
      return this.current;
    }
    this.under = Math.max(0, this.under - interval);
    this.held += interval;
    if (this.trial && this.held >= lowerAfter * 2) {
      this.trial = false;
    }
    if (this.current < 1 && this.held >= this.wait) {
      this.change(Math.min(1, this.current + step));
      this.trial = true;
      this.raised = 0;
    }
    return this.current;
  }

  private change(next: number) {
    if (next === this.current) return;
    this.current = next;
    this.trial = false;
    this.raised = undefined;
    this.under = this.held = 0;
    this.settling = this.options.settle;
    this.changes++;
  }
}
