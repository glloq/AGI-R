/**
 * Types of the Neural Boot V77 engine (`engine.js`, generated from the validated reference page by
 * tools/neural-boot-extract.mjs). The contract is the one of the prototype's `window.NeuralBoot`
 * (docs/neural-boot-v77-integration.md § 5), returned instead of published on `window`.
 */

/** Configuration read once at the start (the prototype's `window.NeuralBootConfig`). */
export interface NeuralBootConfig {
  readonly title?: string;
  readonly levelTitle?: string;
  readonly text?: string;
  readonly fps?: 'auto' | 8 | 9 | 10 | 11 | 12;
  /** A theme name (Vert, Bleu, Rouge…) or a colour `#rrggbb`. */
  readonly lightColor?: string;
  readonly orbColor?: string;
  readonly cubeColor?: string | null;
  readonly orbFx?: NeuralBootOrbFx;
  readonly cubeRays?: boolean;
  /** `new`: a start (double ding when ready); `over`: a recovery. */
  readonly mode?: 'new' | 'over';
  readonly diagnostics?: boolean;
}

export type NeuralBootOrbFx = 'none' | 'sparks' | 'bubbles' | 'rays' | 'orbit' | 'pulse' | 'pixels' | 'rings' | 'arcs' | 'electric' | 'streaks' | 'fireflies';

export interface NeuralBootHooks {
  /** Optional shared Web Audio lease; never close another player's context. */
  acquireAudio?(): { context: AudioContext; release(): void } | undefined;
  volume?(): number;
  onVolume?(listener: (value: number) => void): () => void;
  /** Once, the frame after the iris closed on the cube. */
  onTransfer?(mode: 'new' | 'over'): void;
  /** The first frame of the mini-world was drawn. */
  onFirstFrame?(): void;
}

export interface NeuralBootMetrics {
  readonly phase: 'fly' | 'capture' | 'iris' | 'done';
  readonly ready: boolean;
  readonly authorized: boolean;
  readonly locked: boolean;
  readonly frames: number;
  readonly actualFps: number;
  readonly profile: number;
  readonly fpsMode: 'auto' | number;
  readonly loadTier: number;
  readonly quality: number;
  readonly width: number;
  readonly height: number;
  readonly meanCpuMs: number;
  readonly maxCpuMs: number;
  readonly firstFrameMs: number;
  readonly audioState: string;
  readonly ignitionPrepared: boolean;
  readonly ignitionStarted: boolean;
  readonly introStarted: boolean;
  readonly introSilent: boolean;
  readonly ignitionOffset: number | null;
  readonly ignitionFlashTime: number;
  readonly ignitionPcmBytes: number;
  readonly [key: string]: unknown;
}

export interface NeuralBootLoadStatus {
  /** Real progress, 0 to 1. */
  readonly progress?: number;
  readonly stage?: string;
  /** The last lines of the log (the panel shows three). */
  readonly lines?: readonly string[];
}

export interface NeuralBootEngine {
  readonly config: Readonly<Record<string, unknown>>;
  unlockAudio(event?: Event): boolean;
  setLevelTitle(title: string): void;
  runLoadSteps(steps: Iterable<() => unknown>, options?: { signal?: AbortSignal; budgetMs?: number }): Promise<void>;
  setFPS(value: 'auto' | 8 | 9 | 10 | 11 | 12): boolean;
  setQuality(mode: 'auto' | 'normal' | 'eco' | 'min'): boolean;
  /** Pauses the ball and the camera (a menu is shown over the mini-world); the animation goes on. */
  setInputPaused(paused: boolean): void;
  setLoadStatus(status: NeuralBootLoadStatus): void;
  /** The text of the Zindustries panel (the internal transmissions while the game loads). */
  setLoreText(text: string): void;
  /** Once, while the ball flies: the cube opens. False otherwise. */
  authorizeStart(): boolean;
  getMetrics(): NeuralBootMetrics;
  reset(kind?: 'new' | 'over'): false | void;
  /** Stops the loop, listeners, audio context and buffers; idempotent (false the second time). */
  dispose(): boolean;
}

export const NEURAL_BOOT_CSS: string;
export const NEURAL_BOOT_MARKUP: string;
/** Starts the engine in `root` (markup and styles already in it); null without a 2D canvas. */
export function startNeuralBoot(root: ShadowRoot, options: NeuralBootConfig, hooks: NeuralBootHooks): NeuralBootEngine | null;
