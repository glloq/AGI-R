import { NEURAL_BOOT_CSS, NEURAL_BOOT_MARKUP, startNeuralBoot, type NeuralBootConfig, type NeuralBootEngine, type NeuralBootMetrics } from './engine';

import { audioContext, holdAudioContext } from '../../platform/audio-context';
import { masterVolume, onMasterVolume } from '../../platform/audio-volume';

export type { NeuralBootConfig } from './engine';

/**
 * Neural Boot V77 (lot NB, docs/neural-boot-v77-integration.md): the mini-world shown while the game
 * loads, before Three.js is even requested. This module is the boot's whole cost before the first
 * frame (engine, styles, markup): it imports nothing of the game.
 *
 * Phases of one start (§ 2): `boot-visible` (first frame) → `loading` (real steps arrive) →
 * `awaiting-choice` (home screen over the mini-world, inputs paused) → `preparing-level` →
 * `playable-ready` (the room's first image is drawn: the cube opens) → `absorbing` (the ball is
 * taken in) → `transferred` (the iris closed: the game takes the view) → `disposed`. `failed` when
 * the load fails: the boot gives way at once and never hands over a black view.
 */
export type NeuralBootPhase = 'boot-visible' | 'loading' | 'awaiting-choice' | 'preparing-level' | 'playable-ready' | 'absorbing' | 'transferred' | 'disposed' | 'failed';

export interface NeuralBoot {
  readonly phase: NeuralBootPhase;
  /** A real loading step: shown as the log's current line, `progress` (0 to 1) from real milestones. */
  step(line: string, progress?: number): void;
  setLevelTitle(title: string): void;
  /** The text of the Zindustries panel: the author's message, then the internal transmissions. */
  setText(text: string): void;
  /**
   * A screen of the game shown over the mini-world (the home screen when a save exists): the ball
   * and camera wait meanwhile. `undefined` puts it back where it was.
   */
  over(screen: HTMLElement | undefined): void;
  /** The level is really playable (its first image is drawn): the cube opens. Once; false otherwise. */
  ready(): boolean;
  /** Resolves when the player entered the cube and the boot gave the view to the game. */
  readonly transferred: Promise<void>;
  /** The load failed: the boot is removed without hand-over (the page shows the error). */
  fail(): void;
  /** The page is ready and needs no hand-over (the Lab): the boot is freed at once. */
  close(): void;
  metrics(): NeuralBootMetrics | undefined;
}

/**
 * The author's settings of a level's boot (« Réglages du niveau », Chargement) in the engine's
 * words. Checked by the engine itself (theme names, `#rrggbb`, effects): read from the manifest
 * before any schema is loaded. `title` is the boot's own level title (greg, q. 394), the room's
 * title otherwise; `text` the first message of the Zindustries panel.
 */
export function bootConfig(settings: unknown, roomTitle?: string): NeuralBootConfig {
  const boot = (settings && typeof settings === 'object' ? settings : {}) as Record<string, unknown>;
  const text = (value: unknown) => typeof value === 'string' && value.trim() ? value : undefined;
  const levelTitle = text(boot.title) ?? text(roomTitle);
  return {
    ...(text(boot.light) ? { lightColor: text(boot.light) } : {}),
    ...(text(boot.orb) ? { orbColor: text(boot.orb) } : {}),
    ...(text(boot.effect) ? { orbFx: text(boot.effect) as NeuralBootConfig['orbFx'] } : {}),
    ...(boot.rays === true ? { cubeRays: true } : {}),
    ...(levelTitle ? { levelTitle } : {}),
    ...(text(boot.text) ? { text: text(boot.text) } : {}),
  };
}

/**
 * The Lab's own boot (greg, 2026-12-13): the game's mini-world in green, yellow and red, with the
 * Lab's words. It leaves as soon as the Lab is ready: no cube to enter there.
 */
export const LAB_BOOT: NeuralBootConfig = {
  title: 'Zindustries Lab',
  levelTitle: 'LAB // ATELIER DE CRÉATION',
  text: 'Préparation des ateliers : construire, animer, automatiser… *',
  lightColor: 'Vert',
  orbColor: 'Jaune',
  cubeColor: '#ff3b30',
};

/** Instants of the start (ms since navigation) on `<html>`: tools/boot-bench.mjs and the tests read them. */
function mark(name: 'neuralFirstFrame' | 'neuralReadyAt' | 'neuralTransferAt') {
  document.documentElement.dataset[name] = String(Math.round(performance.now()));
}

/** Lines of the log kept (the panel shows the last three): the current step, the previous ones done. */
const LOG_LINES = 5;
const stem = (line: string) => line.replace(/\s*\d+\/\d+$/, '');

/**
 * Mounts the Neural Boot in `host` (an empty element covering the page), in its own shadow root:
 * its styles and identifiers touch nothing of the page. Returns undefined without a 2D canvas (the
 * page keeps its classic boot screen). `onTransfer` runs once, right before the boot is released.
 */
export function mountNeuralBoot(host: HTMLElement, config: NeuralBootConfig, onTransfer: () => void, options: { pace?: boolean } = {}): NeuralBoot | undefined {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = NEURAL_BOOT_CSS;
  root.innerHTML = NEURAL_BOOT_MARKUP;
  root.prepend(style);
  let phase: NeuralBootPhase = 'boot-visible';
  let engine: NeuralBootEngine | null | undefined;
  const lines: string[] = [];
  let progress = 0;
  let resolveTransfer: () => void = () => undefined;
  let rejectTransfer: (reason: unknown) => void = () => undefined;
  const transferred = new Promise<void>((resolve, reject) => {
    resolveTransfer = resolve;
    rejectTransfer = reject;
  });
  // A failed start is reported by the page, not by an unhandled rejection.
  transferred.catch(() => undefined);
  let parked: { screen: HTMLElement; parent: Node; next: Node | null } | undefined;

  /** Frees everything the boot holds: loop, listeners, audio, canvases, markup, shadow content. */
  function release(next: 'disposed' | 'failed') {
    if (phase === 'disposed' || phase === 'failed') return;
    phase = next;
    handle.over(undefined);
    engine?.dispose();
    engine = undefined;
    root.replaceChildren();
    host.remove();
    delete document.documentElement.dataset.neuralPace;
  }

  engine = startNeuralBoot(root, config, {
    acquireAudio: () => {
      const context = audioContext();
      return context ? { context, release: holdAudioContext() } : undefined;
    },
    volume: masterVolume,
    onVolume: onMasterVolume,
    onFirstFrame: () => mark('neuralFirstFrame'),
    onTransfer: () => {
      if (phase !== 'playable-ready' && phase !== 'absorbing') return;
      phase = 'transferred';
      mark('neuralTransferAt');
      // What the boot cost while the game loaded (tools/boot-bench.mjs): rate, CPU per frame, quality tier.
      const metrics = engine?.getMetrics();
      if (metrics) {
        const data = document.documentElement.dataset;
        data.neuralFps = metrics.actualFps.toFixed(1);
        data.neuralCpuMs = `${metrics.meanCpuMs.toFixed(2)}/${metrics.maxCpuMs.toFixed(1)}`;
        data.neuralTier = String(metrics.loadTier);
        data.neuralFrames = String(metrics.frames);
      }
      // The game takes the view first (its canvas is under the overlay, drawn), then the boot goes.
      try {
        onTransfer();
        resolveTransfer();
      } catch (error) {
        rejectTransfer(error);
      }
      release('disposed');
    },
  });
  if (!engine) {
    root.replaceChildren();
    return undefined;
  }
  // The load leaves the mini-world room to move between its heavy steps (src/loading/browser.ts).
  if (options.pace) document.documentElement.dataset.neuralPace = '';

  const handle: NeuralBoot = {
    get phase() {
      if (phase === 'playable-ready' && engine && engine.getMetrics().phase !== 'fly') return 'absorbing';
      return phase;
    },
    step(line, value) {
      if (!engine || phase === 'transferred') return;
      if (phase === 'boot-visible') phase = 'loading';
      if (value !== undefined) progress = Math.max(progress, Math.min(1, value));
      const previous = lines.at(-1);
      // A counted step (`Chargement des salles 3/7`) updates its own line.
      if (previous && stem(previous) === stem(`[>>] ${line}`)) lines[lines.length - 1] = `[>>] ${line}`;
      else {
        if (previous) lines[lines.length - 1] = previous.replace('[>>]', '[OK]');
        lines.push(`[>>] ${line}`);
      }
      if (lines.length > LOG_LINES) lines.shift();
      engine.setLoadStatus({ progress, stage: line, lines });
    },
    setLevelTitle(title) {
      engine?.setLevelTitle(title);
    },
    setText(text) {
      if (phase !== 'transferred') engine?.setLoreText(text);
    },
    over(screen) {
      if (parked && parked.screen !== screen) {
        parked.screen.removeAttribute('slot');
        parked.parent.insertBefore(parked.screen, parked.next);
        parked = undefined;
      }
      if (screen && !parked && engine) {
        parked = { screen, parent: screen.parentNode!, next: screen.nextSibling };
        screen.slot = 'over';
        host.append(screen);
      }
      engine?.setInputPaused(Boolean(parked));
      if (parked) phase = 'awaiting-choice';
      else if (phase === 'awaiting-choice') phase = 'preparing-level';
    },
    ready() {
      if (!engine || (phase !== 'loading' && phase !== 'preparing-level' && phase !== 'boot-visible')) return false;
      if (!engine.authorizeStart()) return false;
      phase = 'playable-ready';
      progress = 1;
      // Every step is done: the engine adds its own « [OK] Niveau prêt ».
      const last = lines.at(-1);
      if (last) lines[lines.length - 1] = last.replace('[>>]', '[OK]');
      engine.setLoadStatus({ progress, stage: 'Niveau prêt', lines });
      mark('neuralReadyAt');
      return true;
    },
    transferred,
    fail() {
      rejectTransfer(new Error('Chargement interrompu.'));
      release('failed');
    },
    close() {
      if (phase === 'disposed' || phase === 'failed') return;
      mark('neuralReadyAt');
      release('disposed');
    },
    metrics: () => engine?.getMetrics(),
  };
  return handle;
}
