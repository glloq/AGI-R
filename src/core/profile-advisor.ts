import { GRAPHICS_PROFILE_IDS, type GraphicsProfile } from './graphics-profiles';

/**
 * Graphics profile of a first launch (docs/32 M2, docs/engine/21). The player's own choice always
 * wins and is remembered. Without one, a machine that draws in software starts in « Économique »,
 * and any other machine starts in « Normal » and is watched for a short while: if it does not
 * hold the frame rate while drawing, « Économique » is advised once. Pure: no DOM, no storage, no
 * renderer; fed with the interval between two consecutive drawn frames, like the resolution
 * governor. It never touches the simulation nor anything a puzzle reads.
 */
export type { GraphicsProfile };

/** Who chose the profile: the player, the software-rendering rule, the measure, or nobody yet. */
export type ProfileSource = 'manual' | 'auto-software' | 'auto-measured' | 'default';

export interface AdvisorOptions {
  /** Milliseconds of drawing judged at a time. */
  readonly window: number;
  /** The rate is « under » below this share of the target. */
  readonly tolerance: number;
  /** Share of a window spent under the target that makes the machine too slow for the profile. */
  readonly slowShare: number;
  /** Windows judged before concluding that the machine holds the profile. */
  readonly windows: number;
  /** Milliseconds of drawing ignored at the start: the first frames pay shaders and buffers. */
  readonly settle: number;
}

export const ADVISOR_DEFAULTS: AdvisorOptions = { window: 5000, tolerance: 0.9, slowShare: 0.75, windows: 3, settle: 1500 };

/** Milliseconds between two frames beyond which the view was stopped, not slow. */
const PAUSE = 1500;

export class ProfileAdvisor {
  private readonly options: AdvisorOptions;
  private watched = 0;
  private slow = 0;
  private judged = 0;
  private settling: number;
  /** The verdict is in: « eco » advised, or the machine held the profile for every window. */
  done = false;

  constructor(options: Partial<AdvisorOptions> = {}) {
    this.options = { ...ADVISOR_DEFAULTS, ...options };
    this.settling = this.options.settle;
  }

  /**
   * One drawn frame, `interval` milliseconds after the previous drawn one, for a target of `rate`
   * images per second. True once, when « Économique » should replace the profile being drawn.
   */
  sample(interval: number, rate: number): boolean {
    if (this.done) return false;
    // A pause (tab hidden, room load, rest) is not a rate.
    if (!(interval > 0) || interval > PAUSE) return false;
    if (this.settling > 0) {
      this.settling -= interval;
      return false;
    }
    const { window, tolerance, slowShare, windows } = this.options;
    this.watched += interval;
    if (interval > 1000 / rate / tolerance) this.slow += interval;
    if (this.watched < window) return false;
    const tooSlow = this.slow >= this.watched * slowShare;
    this.watched = this.slow = 0;
    this.judged++;
    if (tooSlow || this.judged >= windows) this.done = true;
    return tooSlow;
  }
}

/** How long a profile chosen by measure is trusted before the machine is watched again (docs/14: 7 days). */
export const AUTO_PROFILE_DAYS = 7;
/**
 * A measured choice was made for a view of that many pixels: it is forgotten when the view is
 * this many times smaller (docs/14: « changement notable de résolution »), since the machine may
 * hold « Normal » there. A larger view only makes the same machine slower: the choice stands.
 */
export const VIEW_SHRINK = 1.5;
const PROFILES: readonly string[] = GRAPHICS_PROFILE_IDS;

export interface StoredProfile {
  readonly profile: GraphicsProfile;
  readonly source: 'manual' | 'auto-measured';
}

/**
 * The text kept by the browser for a profile choice: the choice, who made it, when, and for a
 * measured one the pixels of the view it was measured on. No hardware fingerprint (docs/14).
 */
export function profileRecord(profile: GraphicsProfile, source: StoredProfile['source'], now: number, pixels?: number) {
  return JSON.stringify({ version: 1, profile, source, at: now, ...(source === 'auto-measured' && pixels ? { pixels: Math.round(pixels) } : {}) });
}

/**
 * Reads a stored choice: the player's own never expires; a measured one is forgotten after
 * `AUTO_PROFILE_DAYS` (a driver update or a closed background program may have changed the
 * answer) or when the view of `pixels` is notably smaller than the one it was measured on.
 * Anything unreadable is no choice.
 */
export function storedProfile(raw: string | null, now: number, pixels?: number): StoredProfile | undefined {
  if (!raw) return undefined;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return undefined;
    const { version, profile, source, at, pixels: measuredOn } = value as Record<string, unknown>;
    if (version !== 1 || typeof profile !== 'string' || !PROFILES.includes(profile)) return undefined;
    if (source === 'manual') return { profile: profile as GraphicsProfile, source };
    if (source !== 'auto-measured' || typeof at !== 'number') return undefined;
    const age = now - at;
    if (!(age >= 0 && age < AUTO_PROFILE_DAYS * 86_400_000)) return undefined;
    if (pixels && typeof measuredOn === 'number' && pixels * VIEW_SHRINK < measuredOn) return undefined;
    return { profile: profile as GraphicsProfile, source };
  } catch {
    return undefined;
  }
}

/**
 * The profile a session starts with: the stored choice, else « Économique » on software
 * rendering, else « Normal » (then watched by a `ProfileAdvisor`).
 */
export function initialProfile(stored: StoredProfile | undefined, software: boolean | undefined): { profile: GraphicsProfile; source: ProfileSource } {
  if (stored) return stored;
  if (software) return { profile: 'eco', source: 'auto-software' };
  return { profile: 'normal', source: 'default' };
}
